"use client";
import Link from "next/link";
import { useActionState } from "react";
import { createAppToken, revokeAppToken } from "@/app/actions/studioApp";
import Icon from "@/components/Icon";

export default function StudioAppSettings({ createdAt }: { createdAt: string | null }) {
  const [made, create, creating] = useActionState(createAppToken, null);
  const [revoked, revoke, revoking] = useActionState(revokeAppToken, null);
  const error = made?.error ?? revoked?.error;
  return (
    <section className="card anim-rise p-4 sm:p-5 lg:col-span-2">
      <h2 className="font-display mb-1 font-semibold">Aplikasi SELF STUDIODO (Windows)</h2>
      <p className="mb-3 text-sm text-muted">Token ini memberi aplikasi di PC studio akses ke jadwal hari ini, data customer, status Sesi Live, upload foto ke Google Drive, dan link galeri customer. Data keuangan tidak bisa dibuka.</p>
      <p className="mb-3 text-sm">
        <Link href="/unduh" className="inline-flex items-center gap-1.5 font-semibold text-accent hover:underline">
          <Icon name="download" className="size-4" /> Unduh aplikasi &amp; cara pasang
        </Link>
      </p>
      {made?.token && createdAt && (
        <div className="mb-3 rounded-xl bg-oksoft p-3 text-sm">
          <p className="font-semibold text-ok">Salin sekarang, token tidak ditampilkan lagi:</p>
          <code className="mt-1 block select-all break-all rounded-lg bg-panel px-2 py-1.5 text-fg">{made.token}</code>
        </div>
      )}
      {error && <p role="alert" className="mb-3 rounded-xl bg-badsoft px-3 py-2 text-sm font-medium text-bad">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        {createdAt && <span className="badge badge-green">Aktif sejak {createdAt}</span>}
        <form action={create}>
          <button className={`btn ${createdAt ? "btn-sm" : "btn-primary"}`} disabled={creating}>{createdAt ? "Ganti token" : "Buat token"}</button>
        </form>
        {createdAt && (
          <form action={revoke}>
            <button className="btn btn-sm btn-danger" disabled={revoking}>Cabut akses</button>
          </form>
        )}
      </div>
    </section>
  );
}
