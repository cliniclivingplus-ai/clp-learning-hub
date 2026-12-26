"use client";
import { useEffect, useState } from "react";

/**
 * A live "what the learner sees" panel for the lesson editor - fed straight
 * from the form's in-memory state, not from what's saved in the database.
 * Mirrors LessonPlayer's exact priority order:
 *   Bunny Stream -> Google Drive -> YouTube -> Audio -> None.
 */
export default function LessonPreview({
  title,
  youtubeVideoId,
  driveFileId,
  audioFileId,
  bunnyVideoId,
  notes,
}: {
  title: string;
  youtubeVideoId: string;
  driveFileId: string | null;
  audioFileId: string | null;
  bunnyVideoId?: string | null;
  notes: string;
}) {
  const cleanBunnyId = (bunnyVideoId || "").trim();
  const [bunnyEmbedUrl, setBunnyEmbedUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!cleanBunnyId) {
      setBunnyEmbedUrl(null);
      return;
    }
    fetch(`/api/admin/bunny/embed?videoId=${encodeURIComponent(cleanBunnyId)}`)
      .then((r) => (r.ok ? r.json() : { embedUrl: null }))
      .then((d) => { if (active) setBunnyEmbedUrl(d.embedUrl || null); })
      .catch(() => { if (active) setBunnyEmbedUrl(null); });
    return () => { active = false; };
  }, [cleanBunnyId]);

  return (
    <div className="card p-5 sticky top-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <p className="text-[13px] font-bold uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>
          Preview - what the learner sees
        </p>
        {cleanBunnyId && (
          <span
            className="text-[11px] font-bold px-2 py-0.5 rounded-full"
            style={{ background: "var(--success-light)", color: "var(--success)" }}
          >
            Bunny Stream
          </span>
        )}
      </div>

      <p className="text-[13px] font-bold mb-2 uppercase tracking-wide" style={{ color: "var(--primary)" }}>Lesson</p>
      <h2 className="text-lg font-bold mb-4 truncate" style={{ color: "var(--foreground)" }}>
        {title || "Untitled lesson"}
      </h2>

      {cleanBunnyId && bunnyEmbedUrl ? (
        <div className="rounded-2xl overflow-hidden mb-4" style={{ aspectRatio: "16/9", background: "#000" }}>
          <iframe
            key={cleanBunnyId}
            src={bunnyEmbedUrl}
            loading="lazy"
            className="w-full h-full border-0"
            allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
            allowFullScreen
          />
        </div>
      ) : driveFileId ? (
        <div className="rounded-2xl overflow-hidden mb-4" style={{ aspectRatio: "16/9", background: "#000" }}>
          <video key={driveFileId} src={`/api/admin/preview-drive/${driveFileId}`} controls className="w-full h-full" />
        </div>
      ) : youtubeVideoId && youtubeVideoId.length >= 10 ? (
        <div className="rounded-2xl overflow-hidden mb-4" style={{ aspectRatio: "16/9", background: "#000" }}>
          <iframe
            src={`https://www.youtube.com/embed/${youtubeVideoId}`}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : audioFileId ? (
        <div className="rounded-2xl mb-4 p-5 flex flex-col items-center justify-center gap-3"
          style={{ background: "var(--card-secondary)", border: "1px solid var(--border)" }}>
          <p className="text-[13px] font-bold uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>Audio Lesson</p>
          <audio key={audioFileId} src={`/api/admin/preview-drive/${audioFileId}`} controls className="w-full" />
        </div>
      ) : (
        <div className="rounded-2xl mb-4 flex items-center justify-center" style={{ aspectRatio: "16/9", background: "var(--card-secondary)", border: "1px solid var(--border)" }}>
          <p className="text-[15px]" style={{ color: "var(--foreground-muted)" }}>No video for this lesson</p>
        </div>
      )}

      {notes ? (
        <div>
          <h3 className="font-bold mb-2 text-[15px]" style={{ color: "var(--foreground)" }}>Lesson Notes</h3>
          <div className="preview-prose text-[15px] leading-relaxed" style={{ color: "var(--foreground-secondary)" }}
            dangerouslySetInnerHTML={{ __html: notes }} />
        </div>
      ) : (
        <p className="text-[13px]" style={{ color: "var(--foreground-muted)" }}>No notes added yet.</p>
      )}

      <style>{`
        .preview-prose h2 { font-size: 15px; font-weight: 700; margin: 12px 0 6px; color: var(--foreground); }
        .preview-prose h3 { font-size: 13px; font-weight: 600; margin: 10px 0 5px; color: var(--foreground); }
        .preview-prose p { margin: 5px 0; }
        .preview-prose ul { padding-left: 18px; list-style-type: disc; margin: 6px 0; }
        .preview-prose ol { padding-left: 18px; list-style-type: decimal; margin: 6px 0; }
        .preview-prose li { margin: 3px 0; }
        .preview-prose strong { font-weight: 700; color: var(--foreground); }
        .preview-prose a { color: var(--accent-blue); text-decoration: underline; }
        .preview-prose em { font-style: italic; }
        .preview-prose hr { border: none; border-top: 1px solid var(--border); margin: 12px 0; }
      `}</style>
    </div>
  );
}
