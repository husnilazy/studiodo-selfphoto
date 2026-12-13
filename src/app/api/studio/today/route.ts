import { activeRooms, getStudio, listBookings } from "@/lib/data";
import { todayWIB } from "@/lib/format";
import { studioDenied, studioJson } from "@/lib/studioApp";

export const dynamic = "force-dynamic";

/** Jadwal hari ini untuk aplikasi SELF STUDIODO. */
export async function GET(req: Request) {
  const denied = await studioDenied(req);
  if (denied) return denied;
  const date = todayWIB();
  const [studio, rooms, rows] = await Promise.all([getStudio(), activeRooms(), listBookings({ from: date, to: date, limit: 300 })]);
  return studioJson({
    studio: studio.name,
    date,
    rooms: rooms.map((r) => r.name),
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
