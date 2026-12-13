"use server";
import { revalidatePath } from "next/cache";
import { q } from "@/lib/db";
import { actionUser } from "@/lib/auth";
import { safe } from "@/lib/action";
import { extendBooking, finishBooking, startBooking } from "@/lib/sessionStatus";
import type { ActionState } from "@/components/ActionForm";

const touch = (id: number) => { revalidatePath("/live"); revalidatePath("/dashboard"); revalidatePath(`/booking/${id}`); revalidatePath("/booking"); };

/** Tamu tiba: timer sesi dihitung dari sekarang. Booking "Menunggu" otomatis jadi "Terkonfirmasi". */
export async function startSession(id: number, _p: ActionState, _fd: FormData) {
  return safe(async () => {
    await actionUser();
    await startBooking(id);
    touch(id);
  });
}

/** Tambah waktu sesi; ditolak bila bentrok dengan booking berikutnya di ruang yang sama. */
export async function extendSession(id: number, minutes: number, _p: ActionState, _fd: FormData) {
  return safe(async () => {
    await actionUser();
    await extendBooking(id, minutes);
    touch(id);
  });
}

export async function finishSession(id: number, _p: ActionState, _fd: FormData) {
  return safe(async () => {
    await actionUser();
    await finishBooking(id);
    touch(id);
  });
}

export async function markNoShow(id: number, _p: ActionState, _fd: FormData) {
  return safe(async () => {
    await actionUser();
    await q("update bookings set status = 'no_show', started_at = null where id = $1 and finished_at is null", [id]);
    touch(id);
  });
}
