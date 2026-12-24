"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import MemberCardView, { type CardBrand } from "@/components/MemberCardView";
import Icon from "@/components/Icon";
import { toast } from "@/components/Toaster";
import { markCardsPrinted } from "@/app/actions/member";

type M = { id: number; name: string; code: string; tier: string; since: string; printed: boolean; qrSvg: string };
type Stamps = { total: number; filled: number; rewardLabel: string };

const PRESETS = [
  { key: "nama", label: "Kartu nama 90 × 55 mm", w: 90, h: 55 },
  { key: "kredit", label: "Kartu kredit 85,6 × 54 mm", w: 85.6, h: 54 },
  { key: "eu", label: "Kartu nama 85 × 55 mm", w: 85, h: 55 },
] as const;
const A4 = { w: 210, h: 297 };

export default function BatchPrint({ members, brand, stamps, host }: { members: M[]; brand: CardBrand; stamps: Stamps; host: string }) {
  const [sel, setSel] = useState<Set<number>>(() => new Set(members.filter((m) => !m.printed).map((m) => m.id)));
  const [preset, setPreset] = useState<string>("nama");
  const [gap, setGap] = useState(0);
  const [flip, setFlip] = useState<"long" | "short">("long");
  const [sides, setSides] = useState<"both" | "front" | "back">("both");
  const [filter, setFilter] = useState<"todo" | "all">("todo");
  const [pending, start] = useTransition();
  const [afterPrint, setAfterPrint] = useState(false);

  const p = PRESETS.find((x) => x.key === preset) ?? PRESETS[0];
  // Jumlah kolom & baris yang muat di A4 (margin minimal 5 mm), lalu pusatkan.
  const cols = Math.max(1, Math.floor((A4.w - 10 + gap) / (p.w + gap)));
  const rows = Math.max(1, Math.floor((A4.h - 10 + gap) / (p.h + gap)));
  const perPage = cols * rows;
  const gridW = cols * p.w + (cols - 1) * gap, gridH = rows * p.h + (rows - 1) * gap;
  const padX = (A4.w - gridW) / 2, padY = (A4.h - gridH) / 2;

  const chosen = useMemo(() => members.filter((m) => sel.has(m.id)), [members, sel]);
  const pages = useMemo(() => {
    const out: M[][] = [];
    for (let i = 0; i < chosen.length; i += perPage) out.push(chosen.slice(i, i + perPage));
    return out;
  }, [chosen, perPage]);

  useEffect(() => {
    const on = () => { if (sel.size) setAfterPrint(true); };
    window.addEventListener("afterprint", on);
    return () => window.removeEventListener("afterprint", on);
  }, [sel]);

  const shown = filter === "todo" ? members.filter((m) => !m.printed) : members;
  const toggle = (id: number) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const done = (printed: boolean, ids: number[]) => start(async () => {
    await markCardsPrinted(ids, printed);
    toast(printed ? `${ids.length} kartu ditandai sudah dicetak` : `${ids.length} kartu dijadwalkan cetak ulang`);
    setAfterPrint(false);
    if (printed) setSel(new Set());
  });

  /** Posisi sel di halaman belakang: dicerminkan agar tepat di balik kartu depannya saat kertas dibalik. */
  const cellOf = (idx: number, back: boolean) => {
    let r = Math.floor(idx / cols), c = idx % cols;
    if (back) { if (flip === "long") c = cols - 1 - c; else r = rows - 1 - r; }
    return { gridRow: r + 1, gridColumn: c + 1 };
  };

  const sheet = (page: M[], side: "front" | "back", key: string) => (
    <div key={key} className="sheet-page relative bg-white text-[#0b1020] shadow-lg">
      <div className="absolute grid" style={{ left: `${padX}mm`, top: `${padY}mm`, width: `${gridW}mm`, height: `${gridH}mm`, gap: `${gap}mm`, gridTemplateColumns: `repeat(${cols}, ${p.w}mm)`, gridTemplateRows: `repeat(${rows}, ${p.h}mm)` }}>
        {page.map((m, i) => (
          <div key={m.id} className="batch-cell relative" style={cellOf(i, side === "back")}>
            <MemberCardView compact side={side} brand={brand} name={m.name} code={m.code} tier={m.tier} since={m.since} qrSvg={side === "front" ? m.qrSvg : undefined} host={host} stamps={stamps} />
          </div>
        ))}
      </div>
      <span className="no-print absolute bottom-1 right-2 text-[3mm] font-semibold text-[#667089]">{side === "front" ? "DEPAN" : "BELAKANG"} · {key.replace(/\D/g, "")}</span>
    </div>
  );

  return (
    <div className="batch-root">
      <div className="no-print grid gap-5 lg:grid-cols-[22rem_1fr]">
        <div className="space-y-4">
          <section className="card p-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="font-display font-semibold">Pilih kartu ({sel.size})</p>
              <div className="flex gap-1 text-xs font-semibold">
                <button className="btn btn-sm" onClick={() => setSel(new Set(members.filter((m) => !m.printed).map((m) => m.id)))}>Belum dicetak</button>
                <button className="btn btn-sm" onClick={() => setSel(new Set(shown.map((m) => m.id)))}>Semua</button>
                <button className="btn btn-sm" onClick={() => setSel(new Set())}>Kosong</button>
              </div>
            </div>
            <div className="mb-2 flex gap-1 text-xs">
              <button className={`btn btn-sm ${filter === "todo" ? "btn-primary" : ""}`} onClick={() => setFilter("todo")}>Belum dicetak ({members.filter((m) => !m.printed).length})</button>
              <button className={`btn btn-sm ${filter === "all" ? "btn-primary" : ""}`} onClick={() => setFilter("all")}>Semua ({members.length})</button>
            </div>
            <ul className="max-h-72 space-y-1 overflow-auto pr-1">
              {shown.length === 0 && <li className="py-6 text-center text-sm text-muted">Semua kartu sudah dicetak 🎉</li>}
              {shown.map((m) => (
                <li key={m.id}>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-panel2">
                    <input type="checkbox" checked={sel.has(m.id)} onChange={() => toggle(m.id)} className="size-4 accent-[var(--accent)]" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{m.name}</span>
                    <span className="font-mono text-xs text-muted">{m.code}</span>
                    {m.printed && <span className="rounded-full bg-oksoft px-1.5 text-[10px] font-bold text-ok">dicetak</span>}
                  </label>
                </li>
              ))}
            </ul>
          </section>

          <section className="card space-y-3 p-4">
            <p className="font-display font-semibold">Pengaturan kertas</p>
            <label className="block text-xs font-semibold text-muted">Ukuran kartu
              <select className="input mt-1" value={preset} onChange={(e) => setPreset(e.target.value)}>{PRESETS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select>
            </label>
            <label className="block text-xs font-semibold text-muted">Jarak antar kartu: {gap} mm
              <input type="range" min={0} max={6} step={1} value={gap} onChange={(e) => setGap(Number(e.target.value))} className="mt-1 w-full accent-[var(--accent)]" />
            </label>
            <label className="block text-xs font-semibold text-muted">Cara membalik kertas (duplex)
              <select className="input mt-1" value={flip} onChange={(e) => setFlip(e.target.value as "long" | "short")}>
                <option value="long">Balik sisi panjang (umum, otomatis & manual)</option>
                <option value="short">Balik sisi pendek (seperti flip kalender)</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-muted">Cetak
              <select className="input mt-1" value={sides} onChange={(e) => setSides(e.target.value as "both" | "front" | "back")}>
                <option value="both">Depan + belakang (bergantian per lembar)</option>
                <option value="front">Hanya sisi depan</option>
                <option value="back">Hanya sisi belakang</option>
              </select>
            </label>
            <p className="rounded-xl bg-panel2 px-3 py-2 text-xs text-muted">
              A4 muat <b>{cols} × {rows} = {perPage} kartu</b> per lembar · {pages.length} lembar ({pages.length * (sides === "both" ? 2 : 1)} halaman) untuk {chosen.length} kartu.
            </p>
          </section>

          <section className="card space-y-2 p-4">
            <button className="btn btn-primary w-full" disabled={chosen.length === 0} onClick={() => window.print()}><Icon name="printer" className="size-4" /> Cetak {chosen.length} kartu</button>
            {chosen.length > 0 && <button className="btn w-full" disabled={pending} onClick={() => done(true, chosen.map((m) => m.id))}>Tandai {chosen.length} kartu sudah dicetak</button>}
            <ol className="list-decimal space-y-1 pl-5 text-xs text-muted">
              <li>Di dialog cetak: kertas <b>A4</b>, skala <b>100% / Actual size</b>, margin <b>None</b>, aktifkan <b>Background graphics</b>.</li>
              <li>Printer duplex: aktifkan <b>cetak 2 sisi</b> sesuai pilihan balik di atas.</li>
              <li>Manual: cetak <b>Hanya depan</b>, masukkan kembali lembar yang sama, lalu cetak <b>Hanya belakang</b>.</li>
              <li>Coba dulu 1 lembar di kertas bekas, lalu terawang ke arah cahaya untuk cek depan–belakang pas.</li>
            </ol>
          </section>
        </div>

        <div className="min-w-0">
          {afterPrint && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-oksoft px-4 py-3 text-sm font-semibold text-ok">
              <span className="flex-1">Kartu sudah tercetak dengan baik? Tandai {chosen.length} kartu supaya tidak tercetak lagi.</span>
              <button className="btn btn-sm btn-primary" disabled={pending} onClick={() => done(true, chosen.map((m) => m.id))}>Ya, tandai sudah dicetak</button>
              <button className="btn btn-sm" onClick={() => setAfterPrint(false)}>Nanti</button>
            </div>
          )}
          {chosen.length === 0 && <div className="card p-10 text-center text-sm text-muted">Pilih minimal satu member untuk melihat pratinjau lembar A4.</div>}
          <div className="batch-preview flex flex-col items-center gap-6">
            {pages.slice(0, 3).map((pg, i) => (
              <div key={i} className="flex flex-wrap justify-center gap-4">
                {sheetPair(pg, i)}
              </div>
            ))}
            {pages.length > 3 && <p className="text-xs text-muted">Pratinjau 3 lembar pertama · total {pages.length} lembar akan tercetak.</p>}
          </div>
        </div>
      </div>

      {/* Tata letak cetak sebenarnya (semua lembar), disembunyikan di layar */}
      <div className="batch-print hidden print:block">
        {pages.map((pg, i) => (
          <div key={i} className="contents">
            {sides !== "back" && sheet(pg, "front", `f${i + 1}`)}
            {sides !== "front" && sheet(pg, "back", `b${i + 1}`)}
          </div>
        ))}
      </div>
    </div>
  );

  function sheetPair(pg: M[], i: number) {
    return (
      <>
        <div className="sheet-zoom">{sheet(pg, "front", `f${i + 1}`)}</div>
        <div className="sheet-zoom">{sheet(pg, "back", `b${i + 1}`)}</div>
      </>
    );
  }
}
