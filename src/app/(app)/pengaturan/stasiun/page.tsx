import Link from "next/link";
import Icon from "@/components/Icon";
import { PageHeader } from "@/components/ui";
import { latestAppRelease, STATION_RELEASE_REPO } from "@/lib/appRelease";
import { requireUser } from "@/lib/auth";

// Aplikasi internal studio: halaman ini perlu login. File installernya sendiri ada di repo rilis publik.
export const metadata = { title: "Unduh STUDIODO Stasiun" };

const REQUIREMENTS: [string, string][] = [
  ["Sistem", "Windows 11, 64-bit (versi yang sudah diuji)"],
  ["Layar", "Satu atau lebih monitor; banyaknya mengikuti kemampuan kartu grafis"],
  ["Masukan", "Satu mouse (atau layar sentuh) untuk tiap layar; keyboard opsional"],
  ["Self photo", "Pasang SELF STUDIODO lebih dulu (juga dipakai untuk kamera)"],
  ["Kamera", "Paling banyak satu Canon dan satu Sony, disambung kabel USB"],
];

const STEPS = [
  { title: "Pasang", body: "Jalankan installer. Bila muncul \"Windows protected your PC\", pastikan file berasal dari halaman ini, lalu pilih More info → Run anyway." },
  { title: "Atur mouse dan layar", body: "Buka STUDIODO Stasiun, masuk ke Mouse & keyboard, gerakkan tiap mouse sampai kartunya menyala, lalu pilih layarnya. Di menu Layar, pilih isi tiap layar." },
  { title: "Mulai mode stasiun", body: "Tekan Mulai mode stasiun. Untuk berhenti: tombol Hentikan atau Ctrl + Alt + Q. Bila kursor macet: Ctrl + Alt + Del." },
];

const size = (bytes: number) => `${Math.round(bytes / 1024 / 1024)} MB`;
const date = (iso: string) => new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date(iso));

export default async function StationDownloadPage() {
  await requireUser(["owner", "admin"]);
  const release = await latestAppRelease(STATION_RELEASE_REPO);
  return (
    <>
      <PageHeader title="STUDIODO Stasiun" subtitle="Satu PC, banyak layar, tiap layar dengan mouse dan keyboard sendiri." />
      <div className="max-w-2xl">
        <section className="card anim-rise p-5">
          {release ? (
            <>
              <a href={release.url} className="btn btn-primary btn-hero w-full">
                <Icon name="download" className="size-5" /> Unduh versi {release.version}
              </a>
              <p className="mt-3 text-center text-sm text-muted">Windows 64-bit · {size(release.size)} · dirilis {date(release.publishedAt)}</p>
              {release.sha256 && <p className="mt-2 break-all text-center text-xs text-muted">SHA-256: <code>{release.sha256}</code></p>}
            </>
          ) : (
            <p role="status" className="text-center text-sm text-muted">Installer belum bisa diambil. Coba lagi beberapa menit lagi.</p>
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
          <h2 className="font-display mb-3 font-semibold">Langkah pakai</h2>
          <ol className="space-y-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accentsoft text-sm font-bold text-accent">{i + 1}</span>
                <div className="min-w-0 text-sm leading-relaxed">
                  <p className="font-semibold">{s.title}</p>
                  <p>{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <p className="mt-4 text-sm text-muted">Versi awal: mouse kedua, monitor sentuh, dan kamera asli belum diuji. Coba di luar jam studio dulu.</p>
        <p className="mt-4 text-sm">
          <Link href="/pengaturan" className="font-semibold text-accent hover:underline">← Kembali ke Pengaturan</Link>
        </p>
      </div>
    </>
  );
}
