"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Gallery } from "@/lib/gallery";

// Galeri acara: dibuka tamu lewat QR. Hanya melihat dan mengunduh; foto baru muncul sendiri.
const thumb = (id: string, w: number) => `https://lh3.googleusercontent.com/d/${id}=w${w}`;
const PAGE = 60;

export default function EventGallery({ token, g }: { token: string; g: Gallery }) {
  const router = useRouter();
  const files = [...g.files].reverse(); // terbaru dulu
  const [shown, setShown] = useState(PAGE);
  const [openId, setOpenId] = useState<number | null>(null);
  const swipe = useRef(0);
  const index = files.findIndex((f) => f.id === openId);
  const open = index >= 0 ? files[index] : null;
  const date = g.eventDate ? new Date(g.eventDate + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "";
  const download = (id: number) => `/api/galeri/${token}/file/${id}`;

  // Foto baru diambil selagi halaman dibiarkan terbuka; tidak berjalan saat tab tersembunyi.
  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 15000);
    return () => clearInterval(timer);
  }, [router]);

  const step = useCallback((delta: number) => {
    const next = files[index + delta];
    if (next) setOpenId(next.id);
  }, [files, index]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenId(null);
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = ""; };
  }, [open, step]);

  return (
    <main className="min-h-dvh bg-bg px-3 pb-24 text-fg sm:px-6">
      <header className="mx-auto max-w-6xl py-10 text-center">
        <p className="text-xs font-semibold uppercase tracking-[.25em] text-muted">{g.studio.name}</p>
        <h1 className="font-display mt-2 text-3xl font-semibold sm:text-5xl">{g.customer.name}</h1>
        <p className="mt-2 text-sm text-muted">{date} · {files.length} foto</p>
        {files.length > 1 && (
          <a href={`/api/galeri/${token}/zip`} className="btn btn-primary mt-5 inline-flex">Unduh semua{files.length > 500 ? " (500 pertama)" : ""}</a>
        )}
      </header>

      {files.length === 0 ? (
        <p className="py-16 text-center text-muted">Foto akan muncul di sini begitu dipotret. Biarkan halaman ini terbuka.</p>
      ) : (
        <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {files.slice(0, shown).map((f, i) => (
            <li key={f.id}>
              <button onClick={() => setOpenId(f.id)} aria-label={`Buka foto ${files.length - i}`} className="block aspect-square w-full overflow-hidden rounded-2xl bg-panel2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumb(f.driveId, 600)} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {files.length > shown && (
        <div className="mt-6 text-center"><button className="btn" onClick={() => setShown(shown + PAGE)}>Muat lebih banyak</button></div>
      )}

      {open && (
        <div role="dialog" aria-modal="true" aria-label="Foto" className="fixed inset-0 z-50 flex flex-col gap-3 bg-black/95 p-3 text-white"
          onTouchStart={(e) => { swipe.current = e.touches.length === 1 ? e.touches[0].clientX : 0; }}
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0].clientX - swipe.current;
            if (swipe.current && Math.abs(dx) > 60) step(dx < 0 ? 1 : -1);
          }}>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-white/70">{index + 1} dari {files.length}</span>
            <button className="rounded-full bg-white/10 px-5 py-2.5 font-semibold" onClick={() => setOpenId(null)}>Tutup</button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={open.id} src={thumb(open.driveId, 1800)} alt="" referrerPolicy="no-referrer" className="min-h-0 w-full flex-1 object-contain" />
          <div className="flex items-center justify-center gap-3">
            <button aria-label="Foto sebelumnya" className="size-12 rounded-full bg-white/10 text-2xl disabled:opacity-30" disabled={index <= 0} onClick={() => step(-1)}>‹</button>
            <a href={download(open.id)} className="rounded-full bg-white px-8 py-3 font-semibold text-black">Unduh foto</a>
            <button aria-label="Foto berikutnya" className="size-12 rounded-full bg-white/10 text-2xl disabled:opacity-30" disabled={index >= files.length - 1} onClick={() => step(1)}>›</button>
          </div>
        </div>
      )}
    </main>
  );
}
