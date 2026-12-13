import { recordDriveFile } from "@/lib/driveFiles";
import { studioDenied, studioJson } from "@/lib/studioApp";

export const dynamic = "force-dynamic";

/** Catat foto yang sudah terunggah; langsung "siap" supaya tampil di galeri customer. */
export async function POST(req: Request) {
  const denied = await studioDenied(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => ({}))) as { customerId?: number; bookingId?: number | null; fileId?: unknown };
  const customerId = Number(body.customerId), fileId = String(body.fileId ?? "");
  if (!Number.isInteger(customerId) || !/^[A-Za-z0-9_-]{1,200}$/.test(fileId)) return studioJson({ error: "Data upload tidak valid." }, 400);
  await recordDriveFile({ customerId, bookingId: Number(body.bookingId) || null }, fileId, "foto_asli", "siap", null);
  return studioJson({ ok: true });
}
