"use server";
import { revalidatePath } from "next/cache";
import { actionUser } from "@/lib/auth";
import { newStudioToken, revokeStudioToken } from "@/lib/studioApp";

export type TokenState = { token?: string; error?: string } | null;

/** Buat token baru (token lama langsung tidak berlaku). Hanya Owner. */
export async function createAppToken(_p: TokenState, _fd: FormData): Promise<TokenState> {
  try {
    await actionUser(["owner"]);
    const token = await newStudioToken();
    revalidatePath("/pengaturan");
    return { token };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Gagal membuat token." };
  }
}

export async function revokeAppToken(_p: TokenState, _fd: FormData): Promise<TokenState> {
  try {
    await actionUser(["owner"]);
    await revokeStudioToken();
    revalidatePath("/pengaturan");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Gagal memutuskan aplikasi." };
  }
}
