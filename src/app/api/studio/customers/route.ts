import { q } from "@/lib/db";
import { studioAuth, studioJson } from "@/lib/studioApp";

export const dynamic = "force-dynamic";

/** Cari customer lama (nama/HP/Instagram) untuk sesi walk-in di aplikasi SELF STUDIODO. */
export async function GET(req: Request) {
  const device = await studioAuth(req);
  if (device instanceof Response) return device;
  const term = (new URL(req.url).searchParams.get("q") ?? "").trim().replace(/[%_\\]/g, "").slice(0, 60);
  if (term.length < 2) return studioJson({ customers: [] });
  const customers = await q<{ id: number; name: string; phone: string }>(
    "select id, name, phone from customers where event_date is null and (name ilike $1 or phone ilike $1 or instagram ilike $1) order by created_at desc limit 8",
    [`%${term}%`]);
  return studioJson({ customers });
}

/** Customer walk-in baru (dipakai saat fotonya diunggah dan belum ada di data). */
export async function POST(req: Request) {
  const device = await studioAuth(req);
  if (device instanceof Response) return device;
  const body = (await req.json().catch(() => ({}))) as { name?: unknown; phone?: unknown };
  const name = String(body.name ?? "").trim().slice(0, 80);
  if (!name) return studioJson({ error: "Nama customer wajib diisi." }, 400);
  const [row] = await q<{ id: number }>("insert into customers (name, phone) values ($1, $2) returning id", [name, String(body.phone ?? "").trim().slice(0, 30)]);
  return studioJson({ id: row.id });
}
