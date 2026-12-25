"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, CheckCircle, VideoCameraSlash } from "@phosphor-icons/react";

interface TrainingPlayerProps {
  lessonId: string;
  title: string;
  /** Shown above the title, e.g. "Using Calendly, lesson 2 of 7". */
  context: string;
  driveFileId: string | null;
  bunnyEmbedUrl?: string | null;
  notes: string | null;
  isCompleted: boolean;
  prevLesson: { id: string; title: string } | null;
  nextLesson: { id: string; title: string } | null;
  basePath: string;
}

/** Video, title, watched button and notes. Give it key={lessonId} so nothing carries over. */
export default function TrainingPlayer({
  lessonId, title, context, driveFileId, bunnyEmbedUrl = null, notes, isCompleted, prevLesson, nextLesson, basePath,
}: TrainingPlayerProps) {
  const router = useRouter();
  const [completed, setCompleted] = useState(isCompleted);
  const [marking, setMarking] = useState(false);
  const [error, setError] = useState(false);

  const toggleComplete = async () => {
    const next = !completed;
    setMarking(true);
    setError(false);
    setCompleted(next);
    const res = await fetch("/api/training/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lessonId, completed: next }),
    }).catch(() => null);
    setMarking(false);
    if (!res?.ok) {
      setCompleted(!next);
      setError(true);
      return;
    }
    // The lesson list beside the video shows ticks from the server.
    router.refresh();
  };

  return (
    <div>
      {bunnyEmbedUrl ? (
        <div className="aspect-video rounded-[22px] overflow-hidden bg-black">
          <iframe
            src={bunnyEmbedUrl}
            title={title}
            loading="lazy"
            className="w-full h-full border-0"
            allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
            allowFullScreen
          />
        </div>
      ) : driveFileId ? (
        <div className="aspect-video rounded-[22px] overflow-hidden bg-black">
          <video
            src={`/api/training/lessons/${lessonId}/video`}
            aria-label={title}
            controls
            controlsList="nodownload"
            onContextMenu={(e) => e.preventDefault()}
            className="w-full h-full"
          />
        </div>
      ) : (
        <div className="aspect-[3/1] min-h-40 rounded-[22px] flex flex-col items-center justify-center gap-2" style={{ background: "var(--tint)", color: "var(--world-text)" }}>
          <VideoCameraSlash size={36} weight="fill" />
          <p className="font-bold">The video has not been added yet</p>
        </div>
      )}

      <div className="mt-5 flex items-start justify-between gap-x-6 gap-y-4 flex-wrap">
        <div className="min-w-0 flex-1 basis-64">
          <p className="text-[15px] font-bold" style={{ color: "var(--world-text)" }}>{context}</p>
          <h1 className="text-2xl md:text-3xl mt-0.5">{title}</h1>
        </div>
        <button
          onClick={toggleComplete}
          disabled={marking}
          aria-pressed={completed}
          className={`px-5 py-2.5 rounded-xl text-[15px] font-bold disabled:opacity-60 inline-flex items-center gap-2 ${completed ? "" : "primary-gradient"}`}
          style={completed ? { background: "var(--success-light)", color: "var(--success)" } : undefined}
        >
          {completed ? <CheckCircle size={20} weight="fill" /> : <Check size={18} weight="bold" />}
          {completed ? "Watched" : "Mark as watched"}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-[15px] font-bold" style={{ color: "var(--danger)" }}>
          That did not save. Please try again.
        </p>
      )}

      {notes && (
        <section className="mt-6">
          <h2 className="text-lg mb-2">Notes</h2>
          <p className="whitespace-pre-wrap leading-relaxed max-w-[70ch]" style={{ color: "var(--foreground-secondary)" }}>{notes}</p>
        </section>
      )}

      {(prevLesson || nextLesson) && (
        <nav aria-label="Previous and next lesson" className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {prevLesson && (
            <Link href={`${basePath}/training/${prevLesson.id}`} className="card px-4 py-3 flex items-center gap-3 hover:bg-card-secondary">
              <ArrowLeft size={18} weight="bold" className="flex-shrink-0" />
              <span className="min-w-0">
                <span className="block text-[13px]" style={{ color: "var(--foreground-muted)" }}>Previous</span>
                <span className="block text-[15px] font-bold truncate">{prevLesson.title}</span>
              </span>
            </Link>
          )}
          {nextLesson && (
            <Link
              href={`${basePath}/training/${nextLesson.id}`}
              className="card px-4 py-3 flex items-center justify-end gap-3 text-right sm:col-start-2 hover:bg-card-secondary"
              style={completed ? { borderColor: "var(--primary)", background: "var(--primary-light)" } : undefined}
            >
              <span className="min-w-0">
                <span className="block text-[13px]" style={{ color: completed ? "var(--primary)" : "var(--foreground-muted)" }}>Next</span>
                <span className="block text-[15px] font-bold truncate">{nextLesson.title}</span>
              </span>
              <ArrowRight size={18} weight="bold" className="flex-shrink-0" />
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
