import { revalidatePath } from "next/cache";
import { extendBooking, finishBooking, startBooking } from "@/lib/sessionStatus";
import { studioAuth, studioJson } from "@/lib/studioApp";

export const dynamic = "force-dynamic";

/** Waktu kejadian dari aplikasi: diterima bila masuk akal (maks 24 jam ke belakang), selain itu "sekarang". */
function eventTime(value: unknown) {
  const now = Date.now();
  const t = typeof value === "string" ? Date.parse(value) : NaN;
  return new Date(Number.isFinite(t) && t <= now && t > now - 24 * 3600_000 ? t : now);
}

/** Mulai / selesai / tambah waktu sesi, sama seperti tombol di papan Sesi Live. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const device = await studioAuth(req);
  if (device instanceof Response) return device;
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) return studioJson({ error: "Booking tidak valid." }, 400);
  const body = (await req.json().catch(() => ({}))) as { action?: string; at?: string; minutes?: number; force?: boolean };
  const actions: Record<string, () => Promise<void>> = {
    start: () => startBooking(id, eventTime(body.at), device, body.force === true),
    finish: () => finishBooking(id, eventTime(body.at), device.id),
    extend: () => extendBooking(id, Number(body.minutes)),
  };
  const run = body.action && Object.hasOwn(actions, body.action) ? actions[body.action] : null;
  if (!run) return studioJson({ error: "Aksi tidak dikenal." }, 400);
  try {
    await run();
  } catch (e) {
    // Error database bukan salah permintaan: biarkan jadi 500 supaya aplikasi mencoba lagi nanti.
    if ((e as { code?: string })?.code) throw e;
    return studioJson({ error: e instanceof Error ? e.message : "Gagal mengubah sesi." }, 409);
  }
  revalidatePath("/live");
  revalidatePath("/dashboard");
  revalidatePath("/booking");
  revalidatePath(`/booking/${id}`);
  return studioJson({ ok: true });
}
