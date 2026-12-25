import "server-only";
import { createHash } from "node:crypto";

/**
 * Bunny Stream server helpers.
 *
 * Env vars required:
 *   BUNNY_STREAM_LIBRARY_ID  - Numeric Video Library ID (e.g. "412345")
 *   BUNNY_STREAM_API_KEY     - Library API Key (Stream -> Library -> API)
 *   BUNNY_STREAM_TOKEN_KEY   - Optional Embed Token Auth Key (Stream -> Library -> Security)
 *                              When set, embed URLs are SHA-256 signed with an expiry timestamp.
 */

function config() {
  const libraryId = (process.env.BUNNY_STREAM_LIBRARY_ID || "").trim();
  const apiKey = (process.env.BUNNY_STREAM_API_KEY || "").trim();
  const tokenKey = (process.env.BUNNY_STREAM_TOKEN_KEY || "").trim();
  return { libraryId, apiKey, tokenKey };
}

export function bunnyConfigured(): boolean {
  const { libraryId, apiKey } = config();
  return Boolean(libraryId && apiKey);
}

export function getBunnyLibraryId(): string {
  return config().libraryId;
}

/**
 * Builds a signed (or unsigned if BUNNY_STREAM_TOKEN_KEY isn't set yet)
 * Bunny Stream iframe embed URL. Valid for `ttlSeconds` (default 3 hours).
 */
export function buildBunnyEmbedUrl(videoId: string, ttlSeconds = 10800): string | null {
  const { libraryId, tokenKey } = config();
  if (!libraryId || !videoId) return null;

  const base = `https://iframe.mediadelivery.net/embed/${encodeURIComponent(libraryId)}/${encodeURIComponent(videoId)}`;
  const params = new URLSearchParams({
    autoplay: "false",
    loop: "false",
    muted: "false",
    preload: "true",
    responsive: "true",
  });

  if (tokenKey) {
    const expires = Math.floor(Date.now() / 1000) + ttlSeconds;
    const token = createHash("sha256")
      .update(`${tokenKey}${videoId}${expires}`)
      .digest("hex");
    params.set("token", token);
    params.set("expires", String(expires));
  }

  return `${base}?${params.toString()}`;
}

export interface BunnyVideoItem {
  guid: string;
  title: string;
  lengthSeconds: number;
  storageSize: number;
  status: number;
  encodeProgress: number;
  dateUploaded: string;
}

export async function listBunnyVideos(page = 1, itemsPerPage = 100, search = ""): Promise<BunnyVideoItem[]> {
  const { libraryId, apiKey } = config();
  if (!libraryId || !apiKey) throw new Error("Bunny Stream is not configured.");

  const url = new URL(`https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/videos`);
  url.searchParams.set("page", String(page));
  url.searchParams.set("itemsPerPage", String(itemsPerPage));
  url.searchParams.set("orderBy", "date");
  if (search.trim()) url.searchParams.set("search", search.trim());

  const res = await fetch(url, {
    headers: { AccessKey: apiKey, Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Bunny list failed: ${res.status}`);
  const data = (await res.json()) as { items?: any[] };

  return (data.items || []).map((v) => ({
    guid: String(v.guid),
    title: String(v.title || "Untitled video"),
    lengthSeconds: Number(v.length || 0),
    storageSize: Number(v.storageSize || 0),
    status: Number(v.status ?? 0),
    encodeProgress: Number(v.encodeProgress ?? 0),
    dateUploaded: String(v.dateUploaded || ""),
  }));
}

/**
 * Creates a video placeholder in Bunny Stream and returns the SHA-256 TUS
 * presigned upload credentials so the browser can upload large MP4s directly
 * to Bunny without passing through Vercel.
 */
export async function createBunnyVideoForTusUpload(title: string) {
  const { libraryId, apiKey } = config();
  if (!libraryId || !apiKey) throw new Error("Bunny Stream is not configured.");

  const res = await fetch(
    `https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/videos`,
    {
      method: "POST",
      headers: {
        AccessKey: apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ title: title.trim() || "Lesson Video" }),
    }
  );
  if (!res.ok) throw new Error(`Bunny create video failed: ${res.status} ${await res.text()}`);
  const created = (await res.json()) as { guid: string; title: string };
  const videoId = created.guid;

  const expirationTime = Math.floor(Date.now() / 1000) + 3600 * 6; // 6 hours
  const signature = createHash("sha256")
    .update(`${libraryId}${apiKey}${expirationTime}${videoId}`)
    .digest("hex");

  return {
    videoId,
    libraryId,
    expirationTime,
    signature,
    tusEndpoint: "https://video.bunnycdn.com/tusupload",
  };
}
