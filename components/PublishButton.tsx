"use client";
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Publish / Unpublish for a course. Publishing is immediate. Unpublishing asks
 * first and says how many learners it affects, because the learner pages only
 * open published courses: one stray click would lock everyone out.
 */
export default function PublishButton({
  courseId, title, published, onChange,
}: {
  courseId: string;
  title: string;
  published: boolean;
  onChange: (published: boolean) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // null while unknown: still loading, or the lookup failed.
  const [learners, setLearners] = useState<number | null>(null);

  const save = async (next: boolean) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/courses/${courseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ published: next }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.message || "Could not update the course.");
        return;
      }
      dialogRef.current?.close();
      onChange(next);
    } catch {
      setError("Could not reach the server. Nothing was changed.");
    } finally {
      setSaving(false);
    }
  };

  const askToUnpublish = async () => {
    setError(null);
    setLearners(null);
    dialogRef.current?.showModal();
    const { data } = await createClient()
      .from("enrollments").select("patient_id")
      .eq("course_id", courseId).in("status", ["active", "completed"]);
    if (data) setLearners(new Set(data.map((e) => e.patient_id)).size);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => (published ? askToUnpublish() : save(true))}
        disabled={saving}
        className={`px-4 py-2 rounded-xl text-[15px] font-bold disabled:opacity-60 ${published ? "border" : "primary-gradient"}`}
        style={published ? { borderColor: "var(--border)", color: "var(--foreground-secondary)" } : undefined}
      >
        {saving ? "Saving..." : published ? "Unpublish" : "Publish course"}
      </button>
      {error && !published && (
        <p role="alert" className="text-[13px]" style={{ color: "var(--danger)" }}>{error}</p>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="unpublish-title"
        aria-describedby="unpublish-body"
        className="card popover m-auto w-[calc(100%-2rem)] max-w-md p-6 backdrop:bg-black/50"
        style={{ color: "var(--foreground)" }}
      >
        <h2 id="unpublish-title" className="text-xl">Unpublish this course?</h2>
        <div id="unpublish-body" className="mt-3 space-y-2 text-[15px]" style={{ color: "var(--foreground-secondary)" }}>
          <p className="font-bold" style={{ color: "var(--foreground)" }}>{title}</p>
          <p>
            {learners !== null && learners > 0
              ? `${learners} enrolled learner${learners === 1 ? "" : "s"} will not be able to open it, and it will leave the catalog.`
              : "Any enrolled learners will not be able to open it, and it will leave the catalog."}
          </p>
          <p>Progress is kept, and you can publish it again at any time.</p>
        </div>
        {error && <p role="alert" className="mt-3 text-[15px]" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            autoFocus
            onClick={() => dialogRef.current?.close()}
            className="px-4 py-2 rounded-xl text-[15px] font-bold border"
            style={{ borderColor: "var(--border)" }}
          >
            Keep it live
          </button>
          <button
            type="button"
            onClick={() => save(false)}
            disabled={saving}
            className="px-4 py-2 rounded-xl text-[15px] font-bold text-white disabled:opacity-60"
            style={{ background: "var(--deep-rose)" }}
          >
            {saving ? "Saving..." : "Unpublish"}
          </button>
        </div>
      </dialog>
    </>
  );
}
