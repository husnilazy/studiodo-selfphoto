import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { one, q } from "./db";

// Akses aplikasi Windows SELF STUDIODO: satu token per komputer studio, dibuat Owner di Pengaturan.
// Yang disimpan hanya hash-nya, jadi token hanya terlihat sekali saat dibuat.
export type StudioDevice = { id: number; name: string; branchId: number; branch: string; roomId: number | null; room: string | null };
export type Branch = { id: number; name: string };

const digest = (token: string) => createHash("sha256").update(token).digest("hex");
const DEVICE_SELECT = `select d.id, d.name, d.branch_id as "branchId", b.name as branch, d.room_id as "roomId", r.name as room
  from studio_devices d join branches b on b.id = d.branch_id left join rooms r on r.id = d.room_id`;

export const listBranches = () => q<Branch>("select id, name from branches order by id");
export const listDevices = () =>
  q<StudioDevice & { lastSeen: string | null; online: boolean }>(
    DEVICE_SELECT.replace(" from studio_devices", `, d.last_seen_at as "lastSeen", coalesce(d.last_seen_at > now() - interval '2 minutes', false) as online from studio_devices`)
    + " order by b.id, d.name, d.id");

export async function newDevice(name: string, branchId: number, roomId: number | null) {
  const token = `sds_${randomBytes(32).toString("base64url")}`;
  await q("insert into studio_devices (name, branch_id, room_id, token_hash) values ($1, $2, $3, $4)", [name, branchId, roomId, digest(token)]);
  return token;
}

export const removeDevice = (id: number) => q("delete from studio_devices where id = $1", [id]);

export const studioJson = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Komputer pemilik token; bila token salah, respons 401 untuk langsung dikembalikan. */
export async function studioAuth(req: Request): Promise<StudioDevice | NextResponse> {
  const token = /^Bearer (sds_[A-Za-z0-9_-]{20,100})$/.exec(req.headers.get("authorization") ?? "")?.[1];
  const device = token ? await one<StudioDevice>(`${DEVICE_SELECT} where d.token_hash = $1`, [digest(token)]) : null;
  if (!device) return studioJson({ error: "Token aplikasi tidak berlaku." }, 401);
  await q("update studio_devices set last_seen_at = now() where id = $1 and (last_seen_at is null or last_seen_at < now() - interval '1 minute')", [device.id]);
  return device;
}
