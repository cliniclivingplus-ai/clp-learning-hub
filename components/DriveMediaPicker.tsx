"use client";
import { useState, useEffect, useMemo } from "react";
import {
  FolderOpen, MagnifyingGlass, X, PlayCircle, SpeakerHigh, ArrowsClockwise, Check,
} from "@phosphor-icons/react";

interface DriveFile {
  id: string;
  name: string;
  folder: string;
  mimeType: string;
  sizeBytes: number;
  durationMs: number;
}

interface DriveMediaPickerProps {
  kind: "video" | "audio";
  currentFileId: string;
  onSelect: (fileId: string, fileName: string) => void;
}

function formatDuration(ms: number) {
  if (!ms) return "";
  const totalSec = Math.round(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function formatSize(bytes: number) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DriveMediaPicker({ kind, currentFileId, onSelect }: DriveMediaPickerProps) {
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState("ALL");

  const loadFiles = async (refresh = false) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/drive-files?kind=${kind}${refresh ? "&refresh=1" : ""}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Could not load Google Drive files.");
      setFiles(data.files || []);
    } catch (e: any) {
      setError(e?.message || "Could not load Google Drive files.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && files.length === 0 && !loading) {
      loadFiles(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const folders = useMemo(() => {
    const set = new Set(files.map((f) => f.folder));
    return ["ALL", ...Array.from(set).sort()];
  }, [files]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files.filter((f) => {
      if (folder !== "ALL" && f.folder !== folder) return false;
      if (q && !f.name.toLowerCase().includes(q) && !f.folder.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [files, query, folder]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="px-3.5 py-2 rounded-xl text-[13px] font-bold border inline-flex items-center gap-1.5"
        style={{ borderColor: "var(--border)", background: "var(--card-secondary)", color: "var(--foreground)" }}
      >
        <FolderOpen size={15} weight="fill" style={{ color: "var(--primary)" }} />
        Pick {kind} from Google Drive
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "rgba(15, 23, 42, 0.55)" }}
          onClick={() => setOpen(false)}
        >
          <div
            className="card w-full max-w-2xl max-h-[82vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b flex items-center justify-between gap-3" style={{ borderColor: "var(--border)" }}>
              <div>
                <h3 className="font-bold text-base" style={{ color: "var(--foreground)" }}>
                  Select {kind === "video" ? "Video" : "Audio"} from Google Drive
                </h3>
                <p className="text-[13px] mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                  Showing files inside your private lp-learning-hub-videos folder
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadFiles(true)}
                  disabled={loading}
                  title="Refresh Google Drive listing"
                  className="p-2 rounded-lg border disabled:opacity-50"
                  style={{ borderColor: "var(--border)", color: "var(--foreground-secondary)" }}
                >
                  <ArrowsClockwise size={15} className={loading ? "animate-spin" : ""} />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-2 rounded-lg"
                  style={{ color: "var(--foreground-muted)" }}
                  aria-label="Close picker"
                >
                  <X size={16} weight="bold" />
                </button>
              </div>
            </div>

            <div className="px-5 py-3 border-b flex gap-2 flex-wrap" style={{ borderColor: "var(--border-light)", background: "var(--card-secondary)" }}>
              <div className="relative flex-1 min-w-[200px]">
                <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--foreground-muted)" }} />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${files.length} ${kind} files…`}
                  autoFocus
                  className="w-full pl-8 pr-3 py-2 rounded-xl border-2 text-[13px]"
                  style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }}
                />
              </div>
              <select
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                className="px-3 py-2 rounded-xl border-2 text-[13px]"
                style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }}
              >
                {folders.map((f) => (
                  <option key={f} value={f}>
                    {f === "ALL" ? "All folders" : f}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-y-auto flex-1 divide-y" style={{ borderColor: "var(--border-light)" }}>
              {loading && (
                <div className="p-8 text-center text-[15px]" style={{ color: "var(--foreground-muted)" }}>
                  Loading Google Drive files…
                </div>
              )}
              {!loading && error && (
                <div className="p-6 text-center text-[15px]" style={{ color: "var(--danger)" }}>
                  {error}
                </div>
              )}
              {!loading && !error && filtered.length === 0 && (
                <div className="p-8 text-center text-[15px]" style={{ color: "var(--foreground-muted)" }}>
                  No matching {kind} files found. Upload to Google Drive and click Refresh.
                </div>
              )}
              {!loading && !error && filtered.map((file) => {
                const selected = file.id === currentFileId;
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => {
                      onSelect(file.id, file.name);
                      setOpen(false);
                    }}
                    className="w-full px-5 py-3 flex items-center gap-3 text-left transition-colors hover:opacity-90"
                    style={{ background: selected ? "var(--primary-light)" : "transparent" }}
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ background: "var(--card-secondary)", color: "var(--primary)" }}
                    >
                      {kind === "video" ? <PlayCircle size={18} weight="fill" /> : <SpeakerHigh size={18} weight="fill" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold truncate" style={{ color: "var(--foreground)" }}>
                        {file.name}
                      </div>
                      <div className="text-[13px] flex items-center gap-2 mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                        <span>{file.folder}</span>
                        {file.durationMs > 0 && <span>· {formatDuration(file.durationMs)}</span>}
                        {file.sizeBytes > 0 && <span>· {formatSize(file.sizeBytes)}</span>}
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
          </div>
        </div>
      )}
    </>
  );
}
