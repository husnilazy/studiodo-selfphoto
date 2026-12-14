import "server-only";
import { q, tx } from "./db";
import { checkConflict } from "./bookingUtils";

// Status sesi live. Dipakai papan Sesi Live (server action) dan aplikasi SELF STUDIODO (/api/studio).
// `at` = waktu kejadian sebenarnya (aplikasi desktop bisa mengirim menyusul setelah offline).

/**
 * Tamu tiba: timer sesi dihitung dari `at`. Booking "Menunggu" otomatis jadi "Terkonfirmasi".
 * Dari aplikasi studio, booking yang sedang difoto komputer lain ditolak kecuali `force` (ambil alih).
 */
export async function startBooking(id: number, at = new Date(), device: { id: number; branchId: number } | null = null, force = false) {
  if (device) {
    const [room] = await q<{ branch_id: number | null }>("select r.branch_id from bookings b join rooms r on r.id = b.room_id where b.id = $1", [id]);
    if (room?.branch_id && room.branch_id !== device.branchId) throw new Error("Booking ini milik cabang lain.");
  }
  // Syarat kepemilikan ada di update yang sama, jadi dua komputer tidak bisa sama-sama berhasil.
  const r = await q(
    `update bookings set started_at = $2, finished_at = null, studio_device_id = $3::int,
            status = case when status = 'pending' then 'confirmed' else status end
      where id = $1 and status in ('pending','confirmed','done')
        and ($3::int is null or $4::boolean or studio_device_id is null or studio_device_id = $3::int or started_at is null or finished_at is not null)
      returning id`, [id, at.toISOString(), device?.id ?? null, force]);
  if (r.length) return;
  const [holder] = await q<{ name: string }>(
    `select d.name from bookings b join studio_devices d on d.id = b.studio_device_id
      where b.id = $1 and b.status <> 'cancelled' and b.started_at is not null and b.finished_at is null`, [id]);
  throw new Error(holder ? `Booking ini sedang difoto di ${holder.name}.` : "Booking tidak bisa dimulai (sudah dibatalkan atau tidak ditemukan).");
}

export async function finishBooking(id: number, at = new Date(), deviceId: number | null = null) {
  const r = await q(
    `update bookings set finished_at = $2, status = 'done'
      where id = $1 and status in ('pending','confirmed','done') and ($3::int is null or studio_device_id is null or studio_device_id = $3::int)
      returning id`, [id, at.toISOString(), deviceId]);
  if (!r.length) throw new Error("Booking tidak ditemukan, dibatalkan, atau sudah diambil alih komputer lain.");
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
