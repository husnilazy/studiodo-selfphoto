import { q } from "@/lib/db";
import { newToken } from "@/lib/gallery";
import { appOrigin } from "@/lib/gdrive";
import { studioAuth, studioJson } from "@/lib/studioApp";

export const dynamic = "force-dynamic";

/** Link galeri customer (dibuat bila belum ada; link lama tetap dipakai). */
export async function POST(req: Request) {
  const device = await studioAuth(req);
  if (device instanceof Response) return device;
  const body = (await req.json().catch(() => ({}))) as { customerId?: number };
  const customerId = Number(body.customerId);
  if (!Number.isInteger(customerId)) return studioJson({ error: "Customer tidak valid." }, 400);
  const [row] = await q<{ gallery_token: string }>(
    "update customers set gallery_token = coalesce(gallery_token, $2) where id = $1 returning gallery_token", [customerId, newToken()]);
  if (!row) return studioJson({ error: "Customer tidak ditemukan." }, 404);
  return studioJson({ url: `${await appOrigin()}/galeri/${row.gallery_token}` });
}
