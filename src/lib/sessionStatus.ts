import "server-only";
import { q, tx } from "./db";
import { checkConflict } from "./bookingUtils";

// Status sesi live. Dipakai papan Sesi Live (server action) dan aplikasi SELF STUDIODO (/api/studio).
// `at` = waktu kejadian sebenarnya (aplikasi desktop bisa mengirim menyusul setelah offline).

/** Tamu tiba: timer sesi dihitung dari `at`. Booking "Menunggu" otomatis jadi "Terkonfirmasi". */
export async function startBooking(id: number, at = new Date()) {
  const r = await q(
    `update bookings set started_at = $2, finished_at = null,
            status = case when status = 'pending' then 'confirmed' else status end
      where id = $1 and status in ('pending','confirmed','done') returning id`, [id, at.toISOString()]);
  if (!r.length) throw new Error("Booking tidak bisa dimulai (sudah dibatalkan atau tidak ditemukan).");
}

export async function finishBooking(id: number, at = new Date()) {
  const r = await q(
    `update bookings set finished_at = $2, status = 'done'
      where id = $1 and status in ('pending','confirmed','done') returning id`, [id, at.toISOString()]);
  if (!r.length) throw new Error("Booking tidak ditemukan atau sudah dibatalkan.");
}

/** Tambah waktu sesi; ditolak bila bentrok dengan booking berikutnya di ruang yang sama. */
export async function extendBooking(id: number, minutes: number) {
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 120) throw new Error("Durasi tambahan tidak valid.");
  await tx(async (t) => {
    const [b] = await t<{ room_id: number | null; start_at: string; end_at: string }>("select room_id, start_at, end_at from bookings where id = $1 for update", [id]);
    if (!b) throw new Error("Booking tidak ditemukan.");
    const end = new Date(new Date(b.end_at).getTime() + minutes * 60000);
    await checkConflict(t, b.room_id, new Date(b.start_at), end, id);
    await t("update bookings set end_at = $1 where id = $2", [end.toISOString(), id]);
  });
}
