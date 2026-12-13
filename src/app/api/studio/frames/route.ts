import { q } from "@/lib/db";
import { studioDenied, studioJson } from "@/lib/studioApp";

export const dynamic = "force-dynamic";

/** Frame aktif dari Studio Foto, untuk dicetak dari aplikasi SELF STUDIODO. */
export async function GET(req: Request) {
  const denied = await studioDenied(req);
  if (denied) return denied;
  const frames = await q<{ id: number; name: string; category: string; url: string; w: number; h: number; slots: { x: number; y: number; w: number; h: number }[] }>(
    "select id, name, category, url, w, h, slots from frames where active order by name, id");
  return studioJson({ frames });
}
