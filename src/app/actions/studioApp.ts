"use server";
import { revalidatePath } from "next/cache";
import { actionUser } from "@/lib/auth";
import { int, req, safe, str } from "@/lib/action";
import { one, q } from "@/lib/db";
import { newDevice, removeDevice } from "@/lib/studioApp";

export type TokenState = { token?: string; name?: string; error?: string } | null;

/** Daftarkan satu komputer studio dan buat tokennya. Hanya Owner. */
export async function createDevice(_p: TokenState, fd: FormData): Promise<TokenState> {
  try {
    await actionUser(["owner"]);
    const name = req(str(fd, "name"), "Nama komputer wajib diisi.").slice(0, 40);
    const branch = await one<{ id: number }>("select id from branches where id = $1", [int(fd, "branch_id")]);
    if (!branch) throw new Error("Cabang tidak ditemukan.");
    const roomId = int(fd, "room_id") || null;
    if (roomId && !(await one("select 1 from rooms where id = $1 and branch_id = $2", [roomId, branch.id]))) throw new Error("Ruang itu bukan milik cabang yang dipilih.");
    const token = await newDevice(name, branch.id, roomId);
    revalidatePath("/pengaturan");
    return { token, name };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Gagal membuat token." };
  }
}

export async function deleteDevice(id: number) {
  return safe(async () => {
    await actionUser(["owner"]);
    await removeDevice(id);
    revalidatePath("/pengaturan");
  });
}

export async function saveBranch(id: number | null, _p: unknown, fd: FormData) {
  return safe(async () => {
    await actionUser(["owner"]);
    const name = req(str(fd, "name"), "Nama cabang wajib diisi.").slice(0, 60);
    if (id) await q("update branches set name = $1 where id = $2", [name, id]);
    else await q("insert into branches (name) values ($1)", [name]);
    revalidatePath("/pengaturan");
    revalidatePath("/paket");
    revalidatePath("/live");
  });
}
