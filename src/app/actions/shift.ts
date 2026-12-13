"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { tx } from "@/lib/db";
import { actionUser } from "@/lib/auth";
import { int, req, safe, str } from "@/lib/action";
import { postJournal } from "@/lib/ledger";
import { assertDrawerHas, BUSINESS_CASH, cashBalance, DRAWER, getOpenShift, shiftTotals } from "@/lib/shift";
import type { Q } from "@/lib/db";
import { rupiah, todayWIB } from "@/lib/format";
import type { ActionState } from "@/components/ActionForm";

const refresh = () => { revalidatePath("/shift"); revalidatePath("/dashboard"); revalidatePath("/keuangan", "layout"); };

/** Uang yang diambil dari Kas Usaha harus memang ada di sana. */
async function assertBusinessCashHas(q: Q, amount: number) {
  if ((await cashBalance(BUSINESS_CASH, q)) < amount) throw new Error("Saldo Kas Usaha tidak cukup. Pilih uang pribadi pemilik, atau catat dulu uang Kas Usaha di Keuangan.");
}

export async function openShift(_p: ActionState, fd: FormData) {
  return safe(async () => {
    const user = await actionUser();
    const cash = int(fd, "opening_cash");
    if (cash < 0) throw new Error("Modal awal tidak boleh negatif.");
    await tx(async (q) => {
      if (await getOpenShift(q)) throw new Error("Masih ada shift yang terbuka. Tutup dulu sebelum membuka yang baru.");
      let sh: { id: number };
      try {
        [sh] = await q<{ id: number }>("insert into shifts (opened_by, opening_cash, open_note) values ($1,$2,$3) returning id", [user.id, cash, str(fd, "note")]);
      } catch {
        throw new Error("Shift baru saja dibuka dari perangkat lain.");
      }
      // Samakan saldo Kas Laci di buku dengan uang yang benar-benar ada di laci saat ini. Asal/tujuan selisihnya dipilih di form:
      // lebih → diambil dari Kas Usaha atau uang pribadi pemilik (modal); kurang → sudah dipindah ke Kas Usaha (owner/admin)
      // atau benar-benar kurang (beban "Selisih Kas", bukan prive). Prive tetap lewat menu Kas manual.
      await q(`insert into accounts (code, name, type, subtype, cf_category, is_system, sort)
               values ('5110','Selisih Kas','expense','opex','operating',true,59) on conflict (code) do nothing`);
      const gap = cash - (await cashBalance(DRAWER, q));
      if (gap !== 0) {
        const source = str(fd, "gap_source");
        const usaha = source === "usaha";
        if (gap > 0 && !usaha && source !== "modal") throw new Error("Pilih dari mana tambahan uang laci ini.");
        if (gap < 0 && !usaha && source !== "selisih") throw new Error("Uang laci lebih sedikit dari catatan. Pilih keterangannya.");
        if (gap < 0 && usaha && user.role === "kasir") throw new Error("Hanya owner/admin yang bisa menyatakan uang sudah dipindah ke Kas Usaha.");
        if (gap > 0 && usaha) await assertBusinessCashHas(q, gap);
        const other = usaha ? BUSINESS_CASH : gap > 0 ? "3101" : "5110";
        const what = usaha ? (gap > 0 ? "diambil dari Kas Usaha" : "dipindah ke Kas Usaha") : gap > 0 ? "modal dari pemilik" : "selisih kurang, perlu dicek";
        const abs = Math.abs(gap);
        await postJournal(q, {
          date: todayWIB(), memo: `Penyesuaian kas laci saat buka shift #${sh.id} (${what})`, refType: "cash", userId: user.id,
          lines: gap > 0 ? [{ account: DRAWER, debit: abs }, { account: other, credit: abs }] : [{ account: other, debit: abs }, { account: DRAWER, credit: abs }],
        });
      }
    });
    refresh();
    return { ok: true, message: "Shift dibuka. Selamat bekerja!" };
  });
}

/** Kas keluar dari laci selama shift (beli es batu, bayar ojek, dll) — otomatis jadi pengeluaran & jurnal. */
export async function addShiftExpense(_p: ActionState, fd: FormData) {
  return safe(async () => {
    const user = await actionUser();
    const amount = int(fd, "amount");
    if (amount <= 0) throw new Error("Nominal harus lebih dari 0.");
    const note = req(str(fd, "note"), "Tulis keperluan pengeluaran.");
    // "drawer" = diambil dari uang di laci; "owner" = ditalangi pemilik dengan uang pribadi (laci tidak berubah).
    const fromOwner = str(fd, "source") === "owner";
    await tx(async (q) => {
      const sh = await getOpenShift(q);
      if (!sh) throw new Error("Buka shift dulu.");
      const [acc] = await q<{ id: number; code: string }>("select id, code from accounts where id = $1 and type = 'expense' and active", [int(fd, "account_id")]);
      if (!acc) throw new Error("Pilih kategori pengeluaran.");
      if (!fromOwner) await assertDrawerHas(q, sh, amount);
      const [src] = await q<{ id: number; code: string }>("select id, code from accounts where code = $1", [fromOwner ? "3101" : "1101"]);
      const date = todayWIB();
      const [e] = await q<{ id: number }>(
        "insert into expenses (date, account_id, paid_from_account_id, amount, vendor, note, created_by) values ($1,$2,$3,$4,'',$5,$6) returning id",
        [date, acc.id, src.id, amount, note, user.id]);
      const jid = await postJournal(q, {
        date, memo: `${fromOwner ? "Dibayar pribadi (ditalangi pemilik)" : "Kas keluar laci"} (shift #${sh.id}) – ${note}`, refType: "expense", refId: e.id, userId: user.id,
        lines: [{ account: acc.code, debit: amount }, { account: src.code, credit: amount }],
      });
      await q("update expenses set journal_id = $1 where id = $2", [jid, e.id]);
      // Hanya uang yang benar-benar keluar dari laci yang masuk hitungan laci.
      if (!fromOwner) await q("insert into shift_moves (shift_id, amount, note, expense_id, created_by) values ($1,$2,$3,$4,$5)", [sh.id, amount, note, e.id, user.id]);
    });
    refresh();
    return { ok: true, message: fromOwner ? "Tercatat sebagai pengeluaran yang ditalangi pemilik." : "Kas keluar dicatat." };
  });
}

/** Tambah uang ke laci saat shift berjalan, diambil dari Kas Usaha atau uang pribadi pemilik (dicatat sebagai modal). */
export async function addDrawerCash(_p: ActionState, fd: FormData) {
  return safe(async () => {
    const user = await actionUser();
    const amount = int(fd, "amount");
    if (amount <= 0) throw new Error("Nominal harus lebih dari 0.");
    const note = str(fd, "note") || "Tambah uang laci";
    const usaha = str(fd, "source") === "usaha";
    await tx(async (q) => {
      const sh = await getOpenShift(q);
      if (!sh) throw new Error("Buka shift dulu.");
      if (usaha) await assertBusinessCashHas(q, amount);
      const jid = await postJournal(q, {
        date: todayWIB(), memo: `Uang masuk laci (shift #${sh.id}) dari ${usaha ? "Kas Usaha" : "pemilik"} – ${note}`, refType: "cash", userId: user.id,
        lines: [{ account: DRAWER, debit: amount }, { account: usaha ? BUSINESS_CASH : "3101", credit: amount }],
      });
      await q("insert into shift_moves (shift_id, amount, kind, note, journal_id, created_by) values ($1,$2,'in',$3,$4,$5)", [sh.id, amount, note, jid, user.id]);
    });
    refresh();
    return { ok: true, message: "Uang laci ditambahkan." };
  });
}

export async function closeShift(_p: ActionState, fd: FormData) {
  return safe(async () => {
    const user = await actionUser();
    const counted = int(fd, "counted_cash");
    if (counted < 0) throw new Error("Uang fisik di laci tidak bisa minus. Isi 0 bila laci kosong.");
    if (!str(fd, "left_cash")) throw new Error("Isi uang yang disisakan di laci (0 bila semua dipindah).");
    const left = int(fd, "left_cash");
    if (left < 0 || left > counted) throw new Error("Uang yang disisakan di laci tidak boleh lebih besar dari uang yang dihitung.");
    const moved = counted - left;
    const msg = await tx(async (q) => {
      const [sh] = await q<{ id: number; opened_by: number | null; opening_cash: number }>(
        "select id, opened_by, opening_cash from shifts where closed_at is null for update");
      if (!sh) throw new Error("Tidak ada shift yang terbuka.");
      if (sh.opened_by !== user.id && user.role === "kasir") throw new Error("Shift ini dibuka kasir lain. Hanya pembukanya, admin, atau owner yang bisa menutup.");
      const t = await shiftTotals(sh.id, Number(sh.opening_cash), q);
      if (t.expected < 0) throw new Error(`Hitungan laci minus ${rupiah(t.expected)}: uang keluar lebih besar dari uang yang tercatat masuk. Pakai "Tambah Uang Laci" untuk mencatat uang yang sebenarnya ada, lalu tutup shift.`);
      const diff = counted - t.expected;
      const note = str(fd, "note");
      if (diff !== 0 && !note) throw new Error(`Ada selisih ${rupiah(diff)}. Tulis catatan penyebabnya.`);
      let jid: number | null = null;
      if (diff !== 0) {
        // Samakan saldo Kas di buku dengan uang fisik: lebih → pendapatan lain, kurang → Selisih Kas.
        jid = await postJournal(q, {
          date: todayWIB(), memo: `Selisih kas shift #${sh.id} (${diff > 0 ? "lebih" : "kurang"})`, refType: "cash", userId: user.id,
          lines: diff > 0
            ? [{ account: "1101", debit: diff }, { account: "4105", credit: diff }]
            : [{ account: "5110", debit: -diff }, { account: "1101", credit: -diff }],
        });
      }
      // Uang yang tidak disisakan untuk kembalian keluar dari laci, masuk Kas Usaha.
      if (moved > 0) await postJournal(q, {
        date: todayWIB(), memo: `Setoran tutup shift #${sh.id} ke Kas Usaha`, refType: "cash", userId: user.id,
        lines: [{ account: BUSINESS_CASH, debit: moved }, { account: DRAWER, credit: moved }],
      });
      await q(
        `update shifts set closed_by=$1, closed_at=now(), expected_cash=$2, counted_cash=$3, difference=$4,
                sales_cash=$5, sales_qris=$6, sales_transfer=$7, cash_out=$8, close_note=$9, diff_journal_id=$10, cash_in=$12, moved_cash=$13 where id=$11`,
        [user.id, t.expected, counted, diff, t.cash, t.qris, t.transfer, t.cashOut, note, jid, sh.id, t.cashIn, moved]);
      return { id: sh.id, diff };
    });
    refresh();
    // redirect dari server: form tutup shift ikut hilang saat halaman di-refresh, jadi redirect di client tidak sempat jalan.
    redirect(`/shift/${msg.id}`);
  });
}
