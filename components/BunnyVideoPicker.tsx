"use client";
import { useState, useEffect, useRef } from "react";
import {
  CloudArrowUp, FilmStrip, MagnifyingGlass, X, ArrowsClockwise, Check, PlayCircle,
} from "@phosphor-icons/react";

interface BunnyVideo {
  guid: string;
  title: string;
  lengthSeconds: number;
  storageSize: number;
  status: number;
  encodeProgress: number;
}

interface BunnyVideoPickerProps {
  currentVideoId: string;
  defaultTitle?: string;
  onSelect: (videoId: string) => void;
}

function formatDuration(sec: number) {
  if (!sec) return "";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function formatSize(bytes: number) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function b64(str: string) {
  return btoa(unescape(encodeURIComponent(str)));
}

export default function BunnyVideoPicker({
  currentVideoId,
  defaultTitle = "",
  onSelect,
}: BunnyVideoPickerProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"upload" | "library">("upload");
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [videos, setVideos] = useState<BunnyVideo[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  // Direct TUS upload state
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadLabel, setUploadLabel] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadLibrary = async (q = search) => {
    setLoadingList(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/bunny/videos?search=${encodeURIComponent(q)}`);
      const data = await res.json().catch(() => ({}));
      setConfigured(data.configured !== false);
      if (!res.ok) throw new Error(data.message || "Could not load Bunny library.");
      setVideos(data.videos || []);
    } catch (e: any) {
      setError(e?.message || "Could not load Bunny library.");
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (open && configured === null) {
      loadLibrary("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleFileUpload = async (file: File) => {
    setUploading(true);
    setUploadPct(0);
    setError("");
    setUploadLabel(`Preparing upload for ${file.name}…`);

    try {
      // 1. Create video object & get signed TUS headers from our server
      const title = defaultTitle.trim() || file.name.replace(/\.[^.]+$/, "");
      const initRes = await fetch("/api/admin/bunny/videos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const initData = await initRes.json().catch(() => ({}));
      if (!initRes.ok) throw new Error(initData.message || "Failed to initialize Bunny upload.");

      const { videoId, libraryId, expirationTime, signature, tusEndpoint } = initData;

      // 2. Create TUS upload resource directly on Bunny
      const metadata = `filename ${b64(file.name)},filetype ${b64(file.type || "video/mp4")},title ${b64(title)}`;
      const createRes = await fetch(tusEndpoint, {
        method: "POST",
        headers: {
          "Tus-Resumable": "1.0.0",
          "Upload-Length": String(file.size),
          "Upload-Metadata": metadata,
          AuthorizationSignature: signature,
          AuthorizationExpire: String(expirationTime),
          VideoId: videoId,
          LibraryId: String(libraryId),
        },
      });
      if (!createRes.ok) {
        throw new Error(`Bunny TUS init failed (HTTP ${createRes.status})`);
      }
      const uploadUrl = createRes.headers.get("location");
      if (!uploadUrl) throw new Error("Bunny TUS did not return an upload Location.");
      const resolvedUrl = uploadUrl.startsWith("http")
        ? uploadUrl
        : new URL(uploadUrl, tusEndpoint).toString();

      // 3. Stream file in 5 MB TUS chunks directly from browser to Bunny
      const CHUNK_SIZE = 5 * 1024 * 1024;
      let offset = 0;
      while (offset < file.size) {
        const chunk = file.slice(offset, Math.min(offset + CHUNK_SIZE, file.size));
        setUploadLabel(`Uploading ${file.name} (${formatSize(offset)} / ${formatSize(file.size)})…`);
        const patchRes = await fetch(resolvedUrl, {
          method: "PATCH",
          headers: {
            "Tus-Resumable": "1.0.0",
            "Upload-Offset": String(offset),
            "Content-Type": "application/offset+octet-stream",
            AuthorizationSignature: signature,
            AuthorizationExpire: String(expirationTime),
            VideoId: videoId,
            LibraryId: String(libraryId),
          },
          body: chunk,
        });
        if (!patchRes.ok) {
          throw new Error(`Upload chunk failed at ${formatSize(offset)} (HTTP ${patchRes.status})`);
        }
        const nextOffset = Number(patchRes.headers.get("upload-offset") || offset + chunk.size);
        offset = nextOffset;
        setUploadPct(Math.min(100, Math.round((offset / file.size) * 100)));
      }

      setUploadLabel("Upload complete! Bunny is encoding adaptive HLS…");
      onSelect(videoId);
      setTimeout(() => {
        setUploading(false);
        setOpen(false);
      }, 600);
    } catch (e: any) {
      setError(e?.message || "Upload failed.");
      setUploading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="px-3.5 py-2 rounded-xl text-[13px] font-bold border inline-flex items-center gap-1.5"
        style={{ borderColor: "var(--border)", background: "var(--card-secondary)", color: "var(--foreground)" }}
      >
        <FilmStrip size={15} weight="fill" style={{ color: "var(--primary)" }} />
        Upload / Pick Bunny Stream
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "rgba(15, 23, 42, 0.55)" }}
          onClick={() => !uploading && setOpen(false)}
        >
          <div
            className="card w-full max-w-2xl max-h-[82vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b flex items-center justify-between gap-3" style={{ borderColor: "var(--border)" }}>
              <div>
                <h3 className="font-bold text-base" style={{ color: "var(--foreground)" }}>
                  Bunny Stream Video
                </h3>
                <p className="text-[13px] mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                  Adaptive HLS streaming with private signed playback — zero Vercel bandwidth
                </p>
              </div>
              <button
                type="button"
                disabled={uploading}
                onClick={() => setOpen(false)}
                className="p-2 rounded-lg disabled:opacity-40"
                style={{ color: "var(--foreground-muted)" }}
                aria-label="Close Bunny Stream picker"
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            {configured === false ? (
              <div className="p-6 text-[15px] space-y-2" style={{ color: "var(--foreground-secondary)" }}>
                <p className="font-bold" style={{ color: "var(--foreground)" }}>
                  Bunny Stream is not configured yet
                </p>
                <p className="text-[13px] leading-relaxed">
                  Add <code className="font-mono">BUNNY_STREAM_LIBRARY_ID</code>, <code className="font-mono">BUNNY_STREAM_API_KEY</code>, and (optional) <code className="font-mono">BUNNY_STREAM_TOKEN_KEY</code> to your environment variables to enable direct Bunny uploads and streaming.
                </p>
              </div>
            ) : (
              <>
                <div className="px-5 pt-3 flex gap-2 border-b" style={{ borderColor: "var(--border-light)" }}>
                  <button
                    type="button"
                    onClick={() => setTab("upload")}
                    className="px-3.5 py-2 text-[13px] font-bold border-b-2 transition-colors"
                    style={{
                      borderColor: tab === "upload" ? "var(--primary)" : "transparent",
                      color: tab === "upload" ? "var(--primary)" : "var(--foreground-muted)",
                    }}
                  >
                    Upload New Video
                  </button>
                  <button
                    type="button"
                    onClick={() => { setTab("library"); loadLibrary(search); }}
                    className="px-3.5 py-2 text-[13px] font-bold border-b-2 transition-colors"
                    style={{
                      borderColor: tab === "library" ? "var(--primary)" : "transparent",
                      color: tab === "library" ? "var(--primary)" : "var(--foreground-muted)",
                    }}
                  >
                    Pick from Bunny Library ({videos.length})
                  </button>
                </div>

                {error && (
                  <div className="mx-5 mt-3 px-3.5 py-2 rounded-xl text-[13px]" style={{ background: "var(--danger-light)", color: "var(--danger)" }}>
                    {error}
                  </div>
                )}

                {tab === "upload" ? (
                  <div className="p-6">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="video/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFileUpload(f);
                      }}
                    />
                    <div
                      onClick={() => !uploading && fileInputRef.current?.click()}
                      className="rounded-2xl border-2 border-dashed p-10 text-center cursor-pointer transition-colors"
                      style={{ borderColor: "var(--border)", background: "var(--card-secondary)" }}
                    >
                      <CloudArrowUp size={36} weight="fill" className="mx-auto mb-3" style={{ color: "var(--primary)" }} />
                      {uploading ? (
                        <div className="space-y-2.5 max-w-sm mx-auto">
                          <p className="text-[13px] font-semibold" style={{ color: "var(--foreground)" }}>{uploadLabel}</p>
                          <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--border)" }}>
                            <div
                              className="h-full rounded-full transition-all"
                              style={{ width: `${uploadPct}%`, background: "var(--primary)" }}
                            />
                          </div>
                          <p className="text-[13px] font-mono font-bold" style={{ color: "var(--primary)" }}>{uploadPct}%</p>
                        </div>
                      ) : (
                        <>
                          <p className="text-[15px] font-bold mb-1" style={{ color: "var(--foreground)" }}>
                            Click to choose a video file (MP4, MOV, WebM)
                          </p>
                          <p className="text-[13px]" style={{ color: "var(--foreground-muted)" }}>
                            Uploads directly to Bunny Stream with resumable chunks (supports large 1–5 GB classes)
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="px-5 py-3 border-b flex gap-2" style={{ borderColor: "var(--border-light)", background: "var(--card-secondary)" }}>
                      <div className="relative flex-1">
                        <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--foreground-muted)" }} />
                        <input
                          type="text"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && loadLibrary(search)}
                          placeholder="Search Bunny library…"
                          className="w-full pl-8 pr-3 py-2 rounded-xl border-2 text-[13px]"
                          style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => loadLibrary(search)}
                        disabled={loadingList}
                        className="px-3 py-2 rounded-xl border-2 text-[13px] font-bold inline-flex items-center gap-1"
                        style={{ borderColor: "var(--border)", color: "var(--foreground-secondary)" }}
                      >
                        <ArrowsClockwise size={13} className={loadingList ? "animate-spin" : ""} /> Refresh
                      </button>
                    </div>

                    <div className="overflow-y-auto flex-1 divide-y" style={{ borderColor: "var(--border-light)" }}>
                      {loadingList && (
                        <div className="p-8 text-center text-[13px]" style={{ color: "var(--foreground-muted)" }}>
                          Loading Bunny Stream videos…
                        </div>
                      )}
                      {!loadingList && videos.length === 0 && (
                        <div className="p-8 text-center text-[13px]" style={{ color: "var(--foreground-muted)" }}>
                          No videos in your Bunny Stream library yet. Switch to &ldquo;Upload New Video&rdquo; to upload one.
                        </div>
                      )}
                      {!loadingList && videos.map((v) => {
                        const selected = v.guid === currentVideoId;
                        const statusLabel = v.status === 4 ? "Ready" : v.status === 3 ? "Transcoding" : v.encodeProgress > 0 ? `Encoding ${v.encodeProgress}%` : "Processing";
                        return (
                          <button
                            key={v.guid}
                            type="button"
                            onClick={() => {
                              onSelect(v.guid);
                              setOpen(false);
                            }}
                            className="w-full px-5 py-3 flex items-center gap-3 text-left"
                            style={{ background: selected ? "var(--primary-light)" : "transparent" }}
                          >
                            <div
                              className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                              style={{ background: "var(--card-secondary)", color: "var(--primary)" }}
                            >
                              <PlayCircle size={18} weight="fill" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[13px] font-bold truncate" style={{ color: "var(--foreground)" }}>
                                {v.title}
                              </div>
                              <div className="text-[13px] flex items-center gap-2 mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                                <span>{statusLabel}</span>
                                {v.lengthSeconds > 0 && <span>· {formatDuration(v.lengthSeconds)}</span>}
                                {v.storageSize > 0 && <span>· {formatSize(v.storageSize)}</span>}
                              </div>
                            </div>
                            {selected && (
                              <span className="text-[13px] font-bold inline-flex items-center gap-1" style={{ color: "var(--primary)" }}>
                                <Check size={14} weight="bold" /> Selected
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
