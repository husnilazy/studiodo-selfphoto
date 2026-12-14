"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { createDevice, deleteDevice, saveBranch } from "@/app/actions/studioApp";
import ActionForm, { ActionButton } from "@/components/ActionForm";
import Icon from "@/components/Icon";
import Sheet from "@/components/Sheet";
import { Field } from "@/components/ui";

type Branch = { id: number; name: string };
type Device = { id: number; name: string; branch: string; room: string | null; online: boolean; seen: string | null };
type Room = { id: number; name: string; branch_id: number | null };

export default function StudioAppSettings({ devices, branches, rooms }: { devices: Device[]; branches: Branch[]; rooms: Room[] }) {
  const [made, create, creating] = useActionState(createDevice, null);
  const [branch, setBranch] = useState(branches[0]?.id ?? 0);
  return (
    <section className="card anim-rise p-4 sm:p-5 lg:col-span-2">
      <h2 className="font-display mb-1 font-semibold">Aplikasi SELF STUDIODO (Windows)</h2>
      <p className="mb-3 text-sm text-muted">Daftarkan setiap PC studio satu per satu; tiap PC punya tokennya sendiri. Token memberi akses ke jadwal hari ini, data customer, status Sesi Live, upload foto ke Google Drive, dan link galeri. Data keuangan tidak bisa dibuka.</p>
      <p className="mb-3 text-sm">
        <Link href="/unduh" className="inline-flex items-center gap-1.5 font-semibold text-accent hover:underline">
          <Icon name="download" className="size-4" /> Unduh aplikasi &amp; cara pasang
        </Link>
        <Link href="/pengaturan/stasiun" className="ml-4 inline-flex items-center gap-1.5 font-semibold text-accent hover:underline">
          <Icon name="download" className="size-4" /> STUDIODO Stasiun (satu PC, banyak layar)
        </Link>
      </p>

      <h3 className="mb-1 text-sm font-bold">Komputer studio</h3>
      {devices.length === 0 ? <p className="mb-3 text-sm text-muted">Belum ada komputer terdaftar.</p> : (
        <ul className="mb-3 divide-y divide-line">
          {devices.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 py-2.5">
              <span className="min-w-0 flex-1 basis-40">
                <span className="block truncate font-semibold">{d.name}</span>
                <span className="block truncate text-xs text-muted">{[branches.length > 1 ? d.branch : "", d.room ?? "semua ruang", d.seen ? `terakhir aktif ${d.seen}` : "belum pernah tersambung"].filter(Boolean).join(" · ")}</span>
              </span>
              {d.online && <span className="badge badge-green">Online</span>}
              <ActionButton action={deleteDevice.bind(null, d.id)} confirm={`Cabut akses ${d.name}? Aplikasi di PC itu tidak bisa lagi membuka jadwal.`} className="btn btn-sm btn-danger">Cabut akses</ActionButton>
            </li>
          ))}
        </ul>
      )}

      {made?.token && (
        <div className="mb-3 rounded-xl bg-oksoft p-3 text-sm">
          <p className="font-semibold text-ok">Token untuk {made.name}. Salin sekarang, tidak ditampilkan lagi:</p>
          <code className="mt-1 block select-all break-all rounded-lg bg-panel px-2 py-1.5 text-fg">{made.token}</code>
        </div>
      )}
      {made?.error && <p role="alert" className="mb-3 rounded-xl bg-badsoft px-3 py-2 text-sm font-medium text-bad">{made.error}</p>}
      <form action={create} className="flex flex-wrap items-end gap-3">
        <Field label="Nama komputer"><input name="name" className="input" placeholder="mis. PC Ruang 1" maxLength={40} required /></Field>
        {branches.length > 1 ? (
          <Field label="Cabang">
            <select name="branch_id" className="input" value={branch} onChange={(e) => setBranch(Number(e.target.value))}>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>
        ) : <input type="hidden" name="branch_id" value={branch} />}
        <Field label="Ruang utama">
          <select key={branch} name="room_id" className="input" defaultValue="">
            <option value="">Semua ruang</option>
            {rooms.filter((r) => r.branch_id === branch).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </Field>
        <button className="btn btn-primary" disabled={creating}>Tambah komputer</button>
      </form>

      <h3 className="mb-1 mt-5 text-sm font-bold">Cabang</h3>
      <p className="mb-2 text-xs text-muted">Komputer hanya melihat jadwal ruang di cabangnya. Cabang sebuah ruang diatur di Paket &amp; Ruang. Keuangan, shift kasir, dan booking online masih gabungan semua cabang.</p>
      <div className="flex flex-wrap gap-2">
        {branches.map((b) => (
          <Sheet key={b.id} title="Edit Cabang" trigger={<button className="btn btn-sm">{b.name}</button>}><BranchForm branch={b} /></Sheet>
        ))}
        <Sheet title="Cabang Baru" trigger={<button className="btn btn-sm"><Icon name="plus" className="size-4" /> Tambah cabang</button>}><BranchForm /></Sheet>
      </div>
    </section>
  );
}

function BranchForm({ branch }: { branch?: Branch }) {
  return (
    <ActionForm action={saveBranch.bind(null, branch?.id ?? null)}>
      <Field label="Nama cabang"><input name="name" className="input" required maxLength={60} defaultValue={branch?.name} /></Field>
    </ActionForm>
  );
}
