"use client";
import { use, useState, useEffect } from "react";
import { useStaffBasePath } from "@/lib/useStaffBasePath";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { createClient } from "@/lib/supabase/client";
import QuizBuilder from "@/components/QuizBuilder";
import AssignmentBuilder from "@/components/AssignmentBuilder";
import LessonPreview from "@/components/LessonPreview";
import ResourceList, { type Resource } from "@/components/ResourceList";
import DriveMediaPicker from "@/components/DriveMediaPicker";
import BunnyVideoPicker from "@/components/BunnyVideoPicker";
import { parseDriveFileId } from "@/lib/driveFileId";

const RichTextEditor = dynamic(() => import("@/components/RichTextEditor"), { ssr: false });

export default function EditLessonPage({ params }: { params: Promise<{ courseId: string; lessonId: string }> }) {
  const { courseId, lessonId } = use(params);
  const base = useStaffBasePath();
  const router = useRouter();
  const supabase = createClient();

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [youtubeId, setYoutubeId] = useState("");
  const [driveInput, setDriveInput] = useState("");
  const [audioDriveInput, setAudioDriveInput] = useState("");
  const [bunnyVideoId, setBunnyVideoId] = useState("");
  const [notes, setNotes] = useState("");
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const extractYoutubeId = (input: string) => {
    const urlMatch = input.match(/(?:v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    if (urlMatch) return urlMatch[1];
    if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;
    return input;
  };

  useEffect(() => {
    Promise.all([
      supabase.from("lessons").select("*").eq("id", lessonId).single(),
      supabase.from("resources").select("id, url, name").eq("lesson_id", lessonId).order("order_index"),
    ]).then(([{ data }, { data: res }]) => {
      if (data) {
        setTitle(data.title); setSlug(data.slug);
        setYoutubeId(data.youtube_video_id || ""); setDriveInput(data.drive_file_id || "");
        setAudioDriveInput(data.audio_file_id || ""); setBunnyVideoId((data as any).bunny_video_id || "");
        setNotes(data.notes || "");
      }
      setResources(res || []);
      setLoading(false);
    });
  }, [lessonId]);

  const handleSave = async (republishCourse = false) => {
    setSaving(true); setError(""); setSuccessMsg("");
    const payload: Record<string, unknown> = {
      title, slug, youtube_video_id: extractYoutubeId(youtubeId),
      drive_file_id: parseDriveFileId(driveInput),
      audio_file_id: parseDriveFileId(audioDriveInput),
      notes,
    };
    if (bunnyVideoId.trim()) payload.bunny_video_id = bunnyVideoId.trim();
    const res = await fetch(`/api/lessons/${lessonId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) { setSaving(false); setError(data.message || "Failed to save."); return; }

    if (republishCourse) {
      const pubRes = await fetch(`/api/courses/${courseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ published: true, republish: true }),
      });
      if (!pubRes.ok) {
        const pubData = await pubRes.json().catch(() => ({}));
        setSaving(false);
        setError(pubData.message || "Lesson saved, but could not republish the course.");
        return;
      }
      router.refresh();
    }

    setSaving(false);
    setSuccessMsg(republishCourse ? "Lesson saved and course republished live." : "Saved successfully.");
    setTimeout(() => setSuccessMsg(""), 4000);
  };

  const videoPreviewId = youtubeId ? extractYoutubeId(youtubeId) : "";

  if (loading) return <div className="p-8 text-[15px]" style={{ color: "var(--foreground-muted)" }}>Loading...</div>;

  return (
    <div className="p-5 sm:p-8 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Link href={`${base}/courses`} className="text-[15px] inline-flex items-center gap-1.5" style={{ color: "var(--foreground-secondary)" }}><ArrowLeft size={14} weight="bold" /> Courses</Link>
        <span style={{ color: "var(--foreground-muted)" }}>/</span>
        <Link href={`${base}/courses/${courseId}/lessons`} className="text-[15px]" style={{ color: "var(--foreground-secondary)" }}>Lessons</Link>
        <span style={{ color: "var(--foreground-muted)" }}>/</span>
        <span className="text-[15px] font-semibold" style={{ color: "var(--foreground)" }}>Edit Lesson</span>
      </div>

      <h1 className="text-2xl md:text-3xl mb-8" style={{ color: "var(--foreground)" }}>Edit Lesson</h1>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 items-start">
      <div className="space-y-6 max-w-3xl">
        <div className="card p-6 space-y-5">
          <div>
            <label className="block text-[15px] font-semibold mb-2" style={{ color: "var(--foreground)" }}>Lesson Title</label>
            <input type="text" value={title} onChange={e => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border text-[15px]"
              style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }} />
          </div>
          <div>
            <label className="block text-[15px] font-semibold mb-1" style={{ color: "var(--foreground)" }}>URL Slug</label>
            <input type="text" value={slug} onChange={e => setSlug(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border text-[15px]"
              style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }} />
          </div>
        </div>

        <div className="card p-6">
          <label className="block text-[15px] font-semibold mb-1" style={{ color: "var(--foreground)" }}>YouTube Video</label>
          <input type="text" value={youtubeId} onChange={e => setYoutubeId(e.target.value)}
            placeholder="https://youtube.com/watch?v=... or video ID"
            className="w-full px-4 py-2.5 rounded-xl border text-[15px] mb-4"
            style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }} />
          {videoPreviewId && videoPreviewId.length >= 10 && (
            <div className="rounded-xl overflow-hidden" style={{ aspectRatio: "16/9", background: "#000" }}>
              <iframe src={`https://www.youtube.com/embed/${videoPreviewId}`} className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
            </div>
          )}
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
            <label className="block text-[15px] font-semibold" style={{ color: "var(--foreground)" }}>Bunny Stream video (Recommended)</label>
            <BunnyVideoPicker
              currentVideoId={bunnyVideoId}
              defaultTitle={title}
              onSelect={(id) => setBunnyVideoId(id)}
            />
          </div>
          <p className="text-[13px] mb-3" style={{ color: "var(--foreground-muted)" }}>
            Fast adaptive HLS streaming with private signed URLs and zero Vercel bandwidth. When set, this wins over Google Drive and YouTube.
          </p>
          <div className="flex items-center gap-2">
            <input type="text" value={bunnyVideoId} onChange={(e) => setBunnyVideoId(e.target.value)}
              placeholder="Bunny Video GUID (auto-filled when uploaded or picked)"
              className="flex-1 px-4 py-2.5 rounded-xl border text-[15px] font-mono"
              style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }} />
            {bunnyVideoId && (
              <button type="button" onClick={() => setBunnyVideoId("")}
                className="px-3 py-2.5 rounded-xl border text-[13px] font-bold"
                style={{ borderColor: "var(--border)", color: "var(--danger)" }}>
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
            <label className="block text-[15px] font-semibold" style={{ color: "var(--foreground)" }}>Google Drive video</label>
            <DriveMediaPicker
              kind="video"
              currentFileId={parseDriveFileId(driveInput) || ""}
              onSelect={(fileId) => setDriveInput(fileId)}
            />
          </div>
          <p className="text-[13px] mb-3" style={{ color: "var(--foreground-muted)" }}>
            Pick a video from Drive or paste a link / file id. The file stays private in Drive - the hub
            serves it only to learners enrolled in this course. Set this and it replaces YouTube for this lesson.
          </p>
          <input type="text" value={driveInput} onChange={(e) => setDriveInput(e.target.value)}
            placeholder="https://drive.google.com/file/d/.../view"
            className="w-full px-4 py-2.5 rounded-xl border text-[15px]"
            style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }} />
          {driveInput.trim() && (
            <p className="text-[13px] mt-2" style={{ color: parseDriveFileId(driveInput) ? "var(--success)" : "var(--danger)" }}>
              {parseDriveFileId(driveInput)
                ? `File id: ${parseDriveFileId(driveInput)}`
                : "That does not look like a Drive link or file id."}
            </p>
          )}
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
            <label className="block text-[15px] font-semibold" style={{ color: "var(--foreground)" }}>Google Drive audio</label>
            <DriveMediaPicker
              kind="audio"
              currentFileId={parseDriveFileId(audioDriveInput) || ""}
              onSelect={(fileId) => setAudioDriveInput(fileId)}
            />
          </div>
          <p className="text-[13px] mb-3" style={{ color: "var(--foreground-muted)" }}>
            For lessons that are an audio recording instead of a video. Same private Drive proxy.
            Only shown to learners when there is no YouTube or Drive video set above.
          </p>
          <input type="text" value={audioDriveInput} onChange={(e) => setAudioDriveInput(e.target.value)}
            placeholder="https://drive.google.com/file/d/.../view"
            className="w-full px-4 py-2.5 rounded-xl border text-[15px]"
            style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }} />
          {audioDriveInput.trim() && (
            <p className="text-[13px] mt-2" style={{ color: parseDriveFileId(audioDriveInput) ? "var(--success)" : "var(--danger)" }}>
              {parseDriveFileId(audioDriveInput)
                ? `File id: ${parseDriveFileId(audioDriveInput)}`
                : "That does not look like a Drive link or file id."}
            </p>
          )}
        </div>

        <div className="card p-6">
          <label className="block text-[15px] font-semibold mb-1" style={{ color: "var(--foreground)" }}>Lesson Notes</label>
          <p className="text-[13px] mb-3" style={{ color: "var(--foreground-muted)" }}>Learners will see this below the video.</p>
          <RichTextEditor value={notes} onChange={setNotes} placeholder="Type your lesson notes here..." />
        </div>

        <div className="card p-6">
          <ResourceList
            label="Lesson resources"
            prefix={`lessons/${lessonId}`}
            lessonId={lessonId}
            resources={resources}
            onChange={setResources}
          />
        </div>

        {error && <p className="text-[13px]" style={{ color: "var(--danger)" }}>{error}</p>}
        {successMsg && <p className="text-[13px] font-semibold" style={{ color: "var(--success)" }}>{successMsg}</p>}

        <div className="flex items-center gap-3 flex-wrap">
          <button onClick={() => handleSave(true)} disabled={saving}
            className="px-6 py-2.5 rounded-xl text-white text-[15px] font-bold primary-gradient disabled:opacity-60">
            {saving ? "Saving..." : "Save & Republish Course"}
          </button>
          <button onClick={() => handleSave(false)} disabled={saving}
            className="px-5 py-2.5 rounded-xl text-[15px] font-bold border disabled:opacity-60"
            style={{ borderColor: "var(--border)", color: "var(--foreground)" }}>
            Save Only
          </button>
          <Link href={`${base}/courses/${courseId}/lessons`} className="px-5 py-2.5 rounded-xl text-[15px] font-bold border"
            style={{ borderColor: "var(--border)", color: "var(--foreground-secondary)" }}>
            Back to Lessons
          </Link>
        </div>

        {/* Quiz and Assignment builders */}
        <div className="border-t pt-6" style={{ borderColor: "var(--border)" }}>
          <h2 className="font-bold mb-1" style={{ color: "var(--foreground)" }}>Lesson Activities</h2>
          <p className="text-[13px] mb-4" style={{ color: "var(--foreground-muted)" }}>
            Add a quiz and/or assignment for this lesson. Learners will see these after the video and notes.
          </p>
          <QuizBuilder lessonId={lessonId} label="Lesson" />
          <AssignmentBuilder lessonId={lessonId} />
        </div>
      </div>

      <LessonPreview
        title={title}
        youtubeVideoId={videoPreviewId}
        driveFileId={parseDriveFileId(driveInput)}
        audioFileId={parseDriveFileId(audioDriveInput)}
        bunnyVideoId={bunnyVideoId}
        notes={notes}
      />
      </div>
    </div>
  );
}
