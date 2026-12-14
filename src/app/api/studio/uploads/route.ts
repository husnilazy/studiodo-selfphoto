import { q } from "@/lib/db";
import { resolveFolder } from "@/lib/driveFiles";
import { appOrigin, createUploadSession, getConfig } from "@/lib/gdrive";
import { studioAuth, studioJson } from "@/lib/studioApp";

export const dynamic = "force-dynamic";

const MAX_BYTES = 100 * 1024 * 1024;

/** Siapkan folder + sesi upload; aplikasi lalu mengirim foto langsung ke Google Drive. */
export async function POST(req: Request) {
  const device = await studioAuth(req);
  if (device instanceof Response) return device;
  const body = (await req.json().catch(() => ({}))) as { customerId?: number; bookingId?: number | null; name?: unknown; size?: number };
  const customerId = Number(body.customerId), bookingId = Number(body.bookingId) || null, size = Number(body.size);
  const name = String(body.name ?? "").trim().slice(0, 100);
  if (!Number.isInteger(customerId) || !/\.jpe?g$/i.test(name) || !(size > 0 && size <= MAX_BYTES)) return studioJson({ error: "Data upload tidak valid." }, 400);
  if (!(await q("select 1 from customers where id = $1", [customerId])).length) return studioJson({ error: "Customer tidak ditemukan." }, 404);
  // Belum terhubung = masalah pengaturan server; aplikasi menyimpan antreannya dan mencoba lagi.
  if (!(await getConfig())) return studioJson({ error: "Google Drive belum terhubung di Pengaturan web kasir." }, 503);
  const folder = await resolveFolder({ customerId, bookingId });
  return studioJson({ sessionUrl: await createUploadSession(folder, name, "image/jpeg", size, await appOrigin()) });
}
