import { getStudio, listBookings } from "@/lib/data";
import { q } from "@/lib/db";
import { todayWIB } from "@/lib/format";
import { expireStalePending } from "@/lib/online";
import { studioAuth, studioJson } from "@/lib/studioApp";

export const dynamic = "force-dynamic";

/** Jadwal hari ini untuk aplikasi SELF STUDIODO. */
export async function GET(req: Request) {
  const device = await studioAuth(req);
  if (device instanceof Response) return device;
  // Sama seperti halaman web kasir: booking online yang lewat batas DP dilepas dulu.
  await expireStalePending();
  const date = todayWIB();
  const [studio, allRooms, rows, packages] = await Promise.all([
    getStudio(), q<{ id: number; name: string; branch_id: number | null; active: boolean }>("select id, name, branch_id, active from rooms order by sort, id"),
    listBookings({ from: date, to: date, limit: 300 }),
    q<{ name: string; duration: number }>("select name, duration_min as duration from packages where active order by sort, name"),
  ]);
  // Komputer hanya melihat ruang cabangnya; booking tanpa ruang tampil di semua cabang.
  const elsewhere = new Set(allRooms.filter((r) => r.branch_id && r.branch_id !== device.branchId).map((r) => r.id));
  return studioJson({
    studio: studio.name,
    device: { name: device.name, branch: device.branch, room: device.room ?? "" },
    date,
    rooms: allRooms.filter((r) => r.active && !elsewhere.has(r.id)).map((r) => r.name),
    packages,
    bookings: rows
      .filter((b) => b.status !== "cancelled" && b.status !== "no_show" && !(b.room_id && elsewhere.has(b.room_id)))
      .map((b) => ({
        id: b.id, code: b.code, status: b.status, customerId: b.customer_id, customer: b.customer_name, phone: b.customer_phone,
        package: b.package_name ?? "", room: b.room_name ?? "", people: b.people, total: b.total, paid: b.paid,
        busyOn: b.started_at && !b.finished_at && b.studio_device_id && b.studio_device_id !== device.id ? b.device_name ?? "" : "",
        startAt: new Date(b.start_at).toISOString(), endAt: new Date(b.end_at).toISOString(),
        startedAt: b.started_at ? new Date(b.started_at).toISOString() : null,
        finishedAt: b.finished_at ? new Date(b.finished_at).toISOString() : null,
      })),
  });
}
