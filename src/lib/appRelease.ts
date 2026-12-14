import "server-only";

// Versi terbaru aplikasi Windows STUDIODO (SELF STUDIODO dan Stasiun), dibaca dari GitHub Releases.
// Repo rilis harus PUBLIK (isinya hanya installer), karena pengunjung mengunduh langsung dari GitHub.
const REPO = process.env.STUDIO_APP_RELEASE_REPO?.trim() || "husnilazy/self-studiodo-releases";

export const STATION_RELEASE_REPO = "husnilazy/studiodo-stasiun-releases";

export type AppRelease = { version: string; url: string; size: number; publishedAt: string; sha256: string | null };

type GhAsset = { name: string; size: number; browser_download_url: string; digest?: string | null };
type GhRelease = { tag_name: string; published_at: string; assets: GhAsset[] };

/** null bila belum ada rilis berisi installer .exe, atau GitHub sedang tidak bisa dihubungi. */
export async function latestAppRelease(repo = REPO): Promise<AppRelease | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "studiodo-kasir" },
      // Disimpan 10 menit: rilis baru muncul tanpa deploy, dan tidak kena batas permintaan GitHub.
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const release = (await res.json()) as GhRelease;
    const installer = release.assets.find((a) => a.name.toLowerCase().endsWith(".exe"));
    if (!installer?.browser_download_url.startsWith("https://github.com/")) return null;
    return {
      version: release.tag_name.replace(/^v/i, ""),
      url: installer.browser_download_url,
      size: installer.size,
      publishedAt: release.published_at,
      sha256: installer.digest?.startsWith("sha256:") ? installer.digest.slice(7) : null,
    };
  } catch {
    return null;
  }
}
