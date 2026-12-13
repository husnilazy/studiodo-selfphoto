import { activeRooms, getStudio, listBookings } from "@/lib/data";
import { q } from "@/lib/db";
import { todayWIB } from "@/lib/format";
import { expireStalePending } from "@/lib/online";
import { studioDenied, studioJson } from "@/lib/studioApp";

export const dynamic = "force-dynamic";

/** Jadwal hari ini untuk aplikasi SELF STUDIODO. */
export async function GET(req: Request) {
  const denied = await studioDenied(req);
  if (denied) return denied;
  // Sama seperti halaman web kasir: booking online yang lewat batas DP dilepas dulu.
  await expireStalePending();
  const date = todayWIB();
  const [studio, rooms, rows, packages] = await Promise.all([
    getStudio(), activeRooms(), listBookings({ from: date, to: date, limit: 300 }),
    q<{ name: string; duration: number }>("select name, duration_min as duration from packages where active order by sort, name"),
  ]);
  return studioJson({
    studio: studio.name,
    date,
    rooms: rooms.map((r) => r.name),
    packages,
    bookings: rows
      .filter((b) => b.status !== "cancelled" && b.status !== "no_show")
      .map((b) => ({
        id: b.id, code: b.code, status: b.status, customerId: b.customer_id, customer: b.customer_name, phone: b.customer_phone,
        package: b.package_name ?? "", room: b.room_name ?? "", people: b.people, total: b.total, paid: b.paid,
        startAt: new Date(b.start_at).toISOString(), endAt: new Date(b.end_at).toISOString(),
        startedAt: b.started_at ? new Date(b.started_at).toISOString() : null,
        finishedAt: b.finished_at ? new Date(b.finished_at).toISOString() : null,
      })),
  });
}
