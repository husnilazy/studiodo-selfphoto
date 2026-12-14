import { q } from "@/lib/db";
import { newToken } from "@/lib/gallery";
import { appOrigin } from "@/lib/gdrive";
import { studioAuth, studioJson } from "@/lib/studioApp";

export const dynamic = "force-dynamic";

// Acara (wedding dll.) untuk mode acara di aplikasi SELF STUDIODO. Satu acara = satu galeri publik;
// disimpan sebagai customer dengan tanggal acara, jadi unggah dan pengelolaan filenya sama dengan sesi biasa.

/** Acara terbaru, supaya kamera/komputer lain bisa bergabung ke galeri yang sama. */
export async function GET(req: Request) {
  const device = await studioAuth(req);
  if (device instanceof Response) return device;
  const origin = await appOrigin();
  const rows = await q<{ id: number; name: string; date: string; token: string; photos: number }>(
    `select c.id, c.name, c.event_date::text as date, c.gallery_token as token,
            (select count(*)::int from customer_files f where f.customer_id = c.id) as photos
       from customers c where c.event_date is not null and c.gallery_token is not null
      order by c.event_date desc, c.id desc limit 20`);
  return studioJson({ events: rows.map(({ token, ...e }) => ({ ...e, url: `${origin}/galeri/${token}` })) });
}

export async function POST(req: Request) {
  const device = await studioAuth(req);
  if (device instanceof Response) return device;
  const body = (await req.json().catch(() => ({}))) as { name?: unknown; date?: unknown };
  const name = String(body.name ?? "").trim().slice(0, 80);
  const date = String(body.date ?? "");
  if (!name) return studioJson({ error: "Nama acara wajib diisi." }, 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return studioJson({ error: "Tanggal acara tidak valid." }, 400);
  const [row] = await q<{ id: number; token: string }>(
    "insert into customers (name, event_date, gallery_token) values ($1, $2, $3) returning id, gallery_token as token", [name, date, newToken()]);
  return studioJson({ id: row.id, name, date, photos: 0, url: `${await appOrigin()}/galeri/${row.token}` });
}
