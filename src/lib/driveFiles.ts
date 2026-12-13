import "server-only";
import { revalidatePath } from "next/cache";
import { q } from "./db";
import { bookingFolder, customerFolder, fileInfo, shareAnyone } from "./gdrive";

// Folder tujuan & pencatatan file Drive. Dipakai halaman web (server action) dan aplikasi SELF STUDIODO (/api/studio).
export type DriveTarget = { customerId: number; bookingId: number | null };

export async function resolveFolder(t: DriveTarget) {
  if (t.bookingId) {
    const b = await bookingFolder(t.bookingId);
    if (b.customerId !== t.customerId) throw new Error("Booking tidak cocok dengan customer.");
    return b.id;
  }
  return customerFolder(t.customerId);
}

/** Verifikasi file sudah ada di folder yang benar, buka link, lalu catat di File Customer (sekali per file). */
export async function recordDriveFile(t: DriveTarget, fileId: string, kind: string, status: "proses" | "siap", userId: number | null) {
  const folder = await resolveFolder(t);
  const info = await fileInfo(fileId);
  if (!info.parents?.includes(folder)) throw new Error("File tidak berada di folder yang benar.");
  const exists = await q("select 1 from customer_files where customer_id = $1 and drive_file_id = $2", [t.customerId, fileId]);
  if (exists.length) return;
  await shareAnyone(fileId);
  await q(
    `insert into customer_files (customer_id, booking_id, title, url, kind, status, drive_file_id, mime, created_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [t.customerId, t.bookingId, info.name, info.webViewLink ?? `https://drive.google.com/file/d/${fileId}/view`, kind, status, fileId, info.mimeType ?? "", userId]);
  revalidatePath("/file");
  revalidatePath(`/customer/${t.customerId}`);
  if (t.bookingId) revalidatePath(`/booking/${t.bookingId}`);
}
