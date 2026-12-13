import type { Metadata } from "next";
import Link from "next/link";
import Icon from "@/components/Icon";
import { latestAppRelease } from "@/lib/appRelease";

// Halaman publik (tanpa login) untuk memasang aplikasi di PC studio baru.
// Jangan tampilkan token atau data studio/customer di sini.
export const metadata: Metadata = { title: "Unduh SELF STUDIODO untuk Windows" };

const REQUIREMENTS: [string, string][] = [
  ["Sistem", "Windows 10 atau 11, 64-bit"],
  ["Memori", "RAM 8 GB atau lebih (disarankan)"],
  ["Penyimpanan", "SSD dengan ruang kosong untuk foto sesi"],
  ["Kamera", "Sony atau Canon, disambung kabel USB"],
  ["Layar", "Monitor kedua untuk customer (opsional)"],
  ["Cetak", "Printer foto ukuran 4R (opsional)"],
  ["Internet", "Untuk jadwal terbaru dan unggah galeri"],
];

const STEPS: { title: string; body: React.ReactNode }[] = [
  {
    title: "Pasang",
    body: <>Jalankan file installer yang diunduh. Bila muncul peringatan &quot;Windows protected your PC&quot;, pastikan file berasal dari halaman ini, lalu pilih <b>More info</b> → <b>Run anyway</b>.</>,
  },
  { title: "Buka aplikasi", body: <>Buka <b>SELF STUDIODO</b> dari Start menu.</> },
  {
    title: "Tempel token",
    body: (
      <>
        <p>Di web kasir, Owner membuka <b>Pengaturan → Aplikasi SELF STUDIODO (Windows)</b>, membuat token, lalu menyalinnya. Di aplikasi, buka <b>Pengaturan</b>, isi alamat web kasir dan tempel token itu.</p>
        <p className="mt-2 text-muted">Token hanya tampil sekali dan hanya ada satu yang berlaku. Menekan <b>Ganti token</b> memutus PC lain yang memakai token lama.</p>
      </>
    ),
  },
  {
    title: "Sambungkan kamera",
    body: <>Colok kamera lewat USB dan nyalakan. Hanya satu program yang boleh memegang kamera: untuk memotret dari aplikasi, tutup EOS Utility, Imaging Edge, dan Lightroom. Bila tetap memakai EOS Utility atau Imaging Edge, arahkan folder simpannya ke folder <code>_masuk</code> milik aplikasi, lalu di bagian Live View pilih sumber selain <b>Bridge kamera</b>.</>,
  },
];

const size = (bytes: number) => `${Math.round(bytes / 1024 / 1024)} MB`;
const date = (iso: string) => new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date(iso));

export default async function DownloadPage() {
  const release = await latestAppRelease();
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:py-16">
      <p className="text-xs font-bold uppercase tracking-[.18em] text-muted">STUDIODO</p>
      <h1 className="font-serif-ui mt-1 text-4xl sm:text-5xl">SELF STUDIODO</h1>
      <p className="mt-2 text-muted">Aplikasi Windows untuk PC di self photo studio: jadwal sesi, foto dari kamera, cetak, dan galeri customer.</p>

      <section className="card mt-6 p-5">
        {release ? (
          <>
            <a href={release.url} className="btn btn-primary btn-hero w-full">
              <Icon name="download" className="size-5" /> Unduh versi {release.version}
            </a>
            <p className="mt-3 text-center text-sm text-muted">Windows 64-bit · {size(release.size)} · dirilis {date(release.publishedAt)}</p>
            {release.sha256 && <p className="mt-2 break-all text-center text-xs text-muted">SHA-256: <code>{release.sha256}</code></p>}
          </>
        ) : (
          <div role="status" className="text-center">
            <p className="font-display font-semibold">Installer belum tersedia</p>
            <p className="mt-1 text-sm text-muted">Belum ada versi yang bisa diunduh. Coba lagi nanti atau hubungi pengelola STUDIODO.</p>
          </div>
        )}
      </section>

      <section className="card mt-4 p-5">
        <h2 className="font-display mb-3 font-semibold">Syarat PC</h2>
        <dl className="divide-y divide-line text-sm">
          {REQUIREMENTS.map(([k, v]) => (
            <div key={k} className="flex gap-3 py-2">
              <dt className="w-28 shrink-0 text-muted">{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="card mt-4 p-5">
        <h2 className="font-display mb-3 font-semibold">Langkah pasang</h2>
        <ol className="space-y-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accentsoft text-sm font-bold text-accent">{i + 1}</span>
              <div className="min-w-0 text-sm leading-relaxed">
                <p className="font-semibold">{s.title}</p>
                <div>{s.body}</div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <p className="mt-6 text-center text-sm">
        <Link href="/pengaturan" className="font-semibold text-accent hover:underline">Buat token di Pengaturan (perlu login Owner) →</Link>
      </p>
    </main>
  );
}
