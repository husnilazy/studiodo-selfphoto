import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { one, q } from "./db";

// Akses aplikasi Windows SELF STUDIODO: satu token studio, dibuat Owner di Pengaturan.
// Yang disimpan hanya hash-nya, jadi token hanya terlihat sekali saat dibuat.
export type StudioAppInfo = { hash: string; createdAt: string };

const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function studioAppInfo(): Promise<StudioAppInfo | null> {
  const r = await one<{ value: StudioAppInfo }>("select value from settings where key = 'studio_app'");
  return r?.value?.hash ? r.value : null;
}

export async function newStudioToken() {
  const token = `sds_${randomBytes(32).toString("base64url")}`;
  await q("insert into settings (key, value) values ('studio_app', $1::jsonb) on conflict (key) do update set value = excluded.value",
    [JSON.stringify({ hash: digest(token), createdAt: new Date().toISOString() })]);
  return token;
}

export const revokeStudioToken = () => q("delete from settings where key = 'studio_app'");

export const studioJson = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** null bila token benar; selain itu respons 401 untuk langsung dikembalikan. */
export async function studioDenied(req: Request) {
  const token = /^Bearer (sds_[A-Za-z0-9_-]{20,100})$/.exec(req.headers.get("authorization") ?? "")?.[1];
  const info = token ? await studioAppInfo() : null;
  if (token && info && timingSafeEqual(Buffer.from(digest(token)), Buffer.from(info.hash))) return null;
  return studioJson({ error: "Token aplikasi tidak berlaku." }, 401);
}
