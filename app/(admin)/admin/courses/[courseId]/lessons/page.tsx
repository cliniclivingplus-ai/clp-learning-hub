"use client";
import { use, useState, useEffect } from "react";
import { useStaffBasePath } from "@/lib/useStaffBasePath";
import {
  ArrowLeft, ArrowRight, Plus, Stack, PlayCircle, Notebook,
  CaretDown, CaretRight, Trash, CheckCircle, Eye,
  DotsSixVertical, ArrowUp, ArrowDown, PencilSimple, Check, X,
} from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import AssessmentBuilder from "@/components/AssessmentBuilder";
import { accentAt, worldStyle } from "@/lib/categoryColor";
import ResourceList, { type Resource } from "@/components/ResourceList";
import PublishButton from "@/components/PublishButton";
import CourseThumbnail from "@/components/CourseThumbnail";
import { confirmDialog, toast } from "@/components/ui/Feedback";

type Lesson = { id: string; title: string; slug: string; order: number; youtube_video_id: string; drive_file_id: string | null };
type Module = { id: string; title: string; order: number; drip_days: number; resources: Resource[]; lessons: Lesson[] };

export default function LessonsPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = use(params);
  const base = useStaffBasePath();
  const router = useRouter();
  const supabase = createClient();

  const [course, setCourse] = useState<any>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [loading, setLoading] = useState(true);
  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [addingModule, setAddingModule] = useState(false);
  const [showModuleForm, setShowModuleForm] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsTitle, setSettingsTitle] = useState("");
  const [settingsSlug, setSettingsSlug] = useState("");
  const [settingsDescription, setSettingsDescription] = useState("");
  const [settingsCategory, setSettingsCategory] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const [deleting, setDeleting] = useState(false);
  // Module quizzes stay closed until deliberately opened - they are the last
  // step, and an always-open builder drowns out adding lessons.
  const [openQuiz, setOpenQuiz] = useState<string | null>(null);
  const [editingModuleId, setEditingModuleId] = useState<string | null>(null);
  const [editingModuleTitle, setEditingModuleTitle] = useState("");
  const [quickLessonTitles, setQuickLessonTitles] = useState<Record<string, string>>({});
  const [addingQuickLesson, setAddingQuickLesson] = useState<string | null>(null);
  const [draggedModuleId, setDraggedModuleId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [draggedLesson, setDraggedLesson] = useState<{ moduleId: string; lessonId: string } | null>(null);

  const fetchData = async () => {
    const { data: courseData } = await supabase
      .from("courses").select("id, title, slug, description, category, published, thumbnail_url").eq("id", courseId).single();
    setCourse(courseData);
    if (courseData) {
      setSettingsTitle(courseData.title || "");
      setSettingsSlug(courseData.slug || "");
      setSettingsDescription(courseData.description || "");
      setSettingsCategory(courseData.category || "");
    }
    const { data: modulesData } = await supabase
      .from("modules")
      .select("id, title, order, drip_days, resources(id, url, name, order_index), lessons(id, title, slug, order, youtube_video_id, drive_file_id)")
      .eq("course_id", courseId).order("order");
    const sorted = (modulesData || []).map((m: any) => ({
      ...m,
      drip_days: m.drip_days ?? 0,
      lessons: (m.lessons || []).sort((a: any, b: any) => a.order - b.order),
      resources: (m.resources || []).sort((a: any, b: any) => a.order_index - b.order_index),
    }));
    setModules(sorted);
    setLoading(false);
  };

  useEffect(() => { fetchData(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [courseId]);

  const handleAddModule = async () => {
    if (!newModuleTitle.trim()) return;
    setAddingModule(true);
    await supabase.from("modules").insert({
      course_id: courseId, title: newModuleTitle.trim(), order: modules.length + 1,
    });
    setNewModuleTitle(""); setAddingModule(false); setShowModuleForm(false); fetchData();
  };

  const handleDeleteModule = async (moduleId: string) => {
    if (!(await confirmDialog({ title: "Delete this module?", body: "Every lesson inside it is deleted too. This cannot be undone.", confirmLabel: "Delete module" }))) return;
    await supabase.from("modules").delete().eq("id", moduleId); fetchData();
  };

  const handleDeleteLesson = async (lessonId: string) => {
    if (!(await confirmDialog({ title: "Delete this lesson?", body: "This cannot be undone.", confirmLabel: "Delete lesson" }))) return;
    await supabase.from("lessons").delete().eq("id", lessonId); fetchData();
  };

  const handleModuleResourcesChange = (moduleId: string, resources: Resource[]) => {
    setModules(prev => prev.map(m => m.id === moduleId ? { ...m, resources } : m));
  };

  const handleDripDaysChange = async (moduleId: string, rawValue: string) => {
    const parsed = Math.max(0, parseInt(rawValue || "0", 10) || 0);
    setModules(prev => prev.map(m => m.id === moduleId ? { ...m, drip_days: parsed } : m));
    const res = await fetch(`/api/modules/${moduleId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ drip_days: parsed }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.message || "Could not update drip schedule.");
      fetchData();
    }
  };

  const handleRenameModule = async (moduleId: string) => {
    const nextTitle = editingModuleTitle.trim();
    if (!nextTitle) { setEditingModuleId(null); return; }
    setModules(prev => prev.map(m => m.id === moduleId ? { ...m, title: nextTitle } : m));
    setEditingModuleId(null);
    const res = await fetch(`/api/modules/${moduleId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: nextTitle }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.message || "Could not rename module.");
      fetchData();
    }
  };

  const persistModuleOrder = async (nextModules: Module[]) => {
    setModules(nextModules.map((m, idx) => ({ ...m, order: idx + 1 })));
    const res = await fetch(`/api/courses/${courseId}/reorder`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "modules", orderedIds: nextModules.map(m => m.id) }),
    });
    if (!res.ok) fetchData();
  };

  const moveModule = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= modules.length || fromIdx === toIdx) return;
    const next = [...modules];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    persistModuleOrder(next);
  };

  const persistLessonOrder = async (moduleId: string, nextLessons: Lesson[]) => {
    setModules(prev => prev.map(m =>
      m.id === moduleId ? { ...m, lessons: nextLessons.map((l, idx) => ({ ...l, order: idx + 1 })) } : m
    ));
    const res = await fetch(`/api/courses/${courseId}/reorder`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "lessons", moduleId, orderedIds: nextLessons.map(l => l.id) }),
    });
    if (!res.ok) fetchData();
  };

  const moveLesson = (moduleId: string, fromIdx: number, toIdx: number) => {
    const mod = modules.find(m => m.id === moduleId);
    if (!mod || toIdx < 0 || toIdx >= mod.lessons.length || fromIdx === toIdx) return;
    const next = [...mod.lessons];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    persistLessonOrder(moduleId, next);
  };

  const handleQuickAddLesson = async (moduleId: string) => {
    const title = (quickLessonTitles[moduleId] || "").trim();
    if (!title || addingQuickLesson) return;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `lesson-${Date.now()}`;
    setAddingQuickLesson(moduleId);
    const res = await fetch("/api/lessons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ moduleId, title, slug }),
    });
    setAddingQuickLesson(null);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.message || "Could not add lesson.");
      return;
    }
    setQuickLessonTitles(prev => ({ ...prev, [moduleId]: "" }));
    fetchData();
  };

  const handleSaveSettings = async (mode: "save" | "draft" | "republish" = "save") => {
    if (!settingsTitle.trim() || !settingsSlug.trim()) return;
    setSavingSettings(true);
    setSettingsError("");
    const payload: Record<string, unknown> = {
      title: settingsTitle.trim(),
      slug: settingsSlug.trim(),
      description: settingsDescription.trim() || null,
      category: settingsCategory.trim() || null,
    };
    if (mode === "draft") payload.published = false;
    if (mode === "republish") {
      payload.published = true;
      payload.republish = true;
    }
    const res = await fetch(`/api/courses/${courseId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setSavingSettings(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setSettingsError(data.message || "Could not save changes.");
      return;
    }
    const nextPublished = mode === "draft" ? false : mode === "republish" ? true : course?.published;
    setCourse((prev: any) => ({
      ...prev,
      title: settingsTitle.trim(),
      slug: settingsSlug.trim(),
      description: settingsDescription.trim() || null,
      category: settingsCategory.trim() || null,
      published: nextPublished,
    }));
    setShowSettings(false);
    toast.success(
      mode === "republish"
        ? "Changes saved and course republished live."
        : mode === "draft"
          ? "Changes saved as draft (hidden from catalog)."
          : "Changes saved."
    );
    router.refresh();
  };

  const handleRepublishNow = async () => {
    setPublishing(true);
    const res = await fetch(`/api/courses/${courseId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: true, republish: true }),
    });
    setPublishing(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.message || "Could not republish the course.");
      return;
    }
    setCourse((prev: any) => ({ ...prev, published: true }));
    toast.success("Course republished — all latest edits are live for learners.");
    router.refresh();
  };

  const handleDeleteCourse = async () => {
    if (!(await confirmDialog({ title: `Delete "${course?.title}"?`, body: "This permanently removes every module, lesson, quiz and enrollment for this course. It cannot be undone.", confirmLabel: "Delete course" }))) return;
    setDeleting(true);
    const res = await fetch(`/api/courses/${courseId}`, { method: "DELETE" });
    setDeleting(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.message || "Could not delete the course.");
      return;
    }
    router.push(`${base}/courses`);
    router.refresh();
  };

  const inputStyle = { borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" };
  const totalLessons = modules.reduce((acc, m) => acc + m.lessons.length, 0);

  // Where the course is in the build: module -> lessons -> ready.
  const step = modules.length === 0 ? 1 : totalLessons === 0 ? 2 : 3;

  const moduleForm = (autoFocus = false) => (
    <div className="flex gap-2 flex-wrap">
      <input
        type="text"
        value={newModuleTitle}
        autoFocus={autoFocus}
        onChange={(e) => setNewModuleTitle(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && handleAddModule()}
        placeholder="e.g. Understanding Your Gut"
        aria-label="Module title"
        className="flex-1 min-w-[200px] px-4 py-2.5 rounded-xl border text-[15px]"
        style={inputStyle}
      />
      <button
        onClick={handleAddModule}
        disabled={addingModule || !newModuleTitle.trim()}
        className="px-5 py-2.5 rounded-xl text-[15px] font-bold disabled:opacity-60 primary-gradient"
      >
        {addingModule ? "Adding…" : "Add module"}
      </button>
    </div>
  );

  if (loading) {
    return (
      <div className="p-5 sm:p-8 max-w-3xl mx-auto space-y-4">
        <div className="skeleton h-6 w-48 rounded-lg" />
        <div className="skeleton h-24 rounded-2xl" />
        <div className="skeleton h-24 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="p-5 sm:p-8 max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-4">
        <Link href={`${base}/courses`} className="text-[15px] inline-flex items-center gap-1.5" style={{ color: "var(--foreground-secondary)" }}>
          <ArrowLeft size={14} weight="bold" /> Courses
        </Link>
        <span style={{ color: "var(--foreground-muted)" }}>/</span>
        <span className="text-[15px] font-semibold truncate" style={{ color: "var(--foreground)" }}>{course?.title}</span>
      </div>

      <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
        <div className="flex items-start gap-4">
          <CourseThumbnail
            courseId={courseId}
            thumbnailUrl={course?.thumbnail_url ?? null}
            onChange={(url) => setCourse((prev: any) => ({ ...prev, thumbnail_url: url }))}
          />
          <div>
            <h1 className="text-3xl md:text-4xl" style={{ color: "var(--foreground)" }}>
              Course content
            </h1>
            <p className="text-[15px] mt-1" style={{ color: "var(--foreground-secondary)" }}>
              {modules.length === 0
                ? "Build the course by adding modules, then lessons inside them."
                : `${modules.length} module${modules.length !== 1 ? "s" : ""} · ${totalLessons} lesson${totalLessons !== 1 ? "s" : ""}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="px-4 py-2 rounded-xl text-[15px] font-bold border"
            style={{ borderColor: "var(--border)", color: "var(--foreground-secondary)" }}
          >
            {showSettings ? "Hide settings" : "Course settings"}
          </button>
          <button
            type="button"
            onClick={handleRepublishNow}
            disabled={publishing}
            className="px-4 py-2 rounded-xl text-[15px] font-bold border inline-flex items-center gap-1.5 disabled:opacity-60"
            style={{
              borderColor: "var(--success)",
              background: "var(--success-light)",
              color: "var(--success)",
            }}
          >
            <CheckCircle size={15} weight="fill" />
            {publishing ? "Publishing…" : course?.published ? "Republish" : "Publish"}
          </button>
          {totalLessons > 0 && (
            <Link
              href={`${base}/courses/${courseId}/preview`}
              className="px-4 py-2 rounded-xl text-[15px] font-bold text-white primary-gradient inline-flex items-center gap-1.5"
            >
              <Eye size={15} weight="bold" /> Preview course
            </Link>
          )}
        </div>
      </div>

      {showSettings && (
        <div className="card p-6 mb-6 space-y-4">
          <h3 className="font-bold text-[15px]" style={{ color: "var(--foreground)" }}>Course settings</h3>
          <div>
            <label className="block text-[15px] font-semibold mb-1" style={{ color: "var(--foreground)" }}>Course Title</label>
            <input type="text" value={settingsTitle} onChange={e => setSettingsTitle(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border text-[15px]" style={inputStyle} />
          </div>
          <div>
            <label className="block text-[15px] font-semibold mb-1" style={{ color: "var(--foreground)" }}>URL Slug</label>
            <div className="flex items-center gap-2">
              <span className="text-[15px] px-3 py-2.5 rounded-xl border" style={{ borderColor: "var(--border)", background: "var(--card-secondary)", color: "var(--foreground-muted)" }}>/courses/</span>
              <input type="text" value={settingsSlug} onChange={e => setSettingsSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""))}
                className="flex-1 px-4 py-2.5 rounded-xl border text-[15px]" style={inputStyle} />
            </div>
          </div>
          <div>
            <label className="block text-[15px] font-semibold mb-1" style={{ color: "var(--foreground)" }}>Description</label>
            <textarea value={settingsDescription} onChange={e => setSettingsDescription(e.target.value)} rows={3}
              className="w-full px-4 py-2.5 rounded-xl border text-[15px] resize-none" style={inputStyle} />
          </div>
          <div>
            <label className="block text-[15px] font-semibold mb-1" style={{ color: "var(--foreground)" }}>Category</label>
            <input type="text" value={settingsCategory} onChange={e => setSettingsCategory(e.target.value)}
              placeholder="e.g. Heart Health"
              className="w-full px-4 py-2.5 rounded-xl border text-[15px]" style={inputStyle} />
          </div>
          {settingsError && <p className="text-[13px]" style={{ color: "var(--danger)" }}>{settingsError}</p>}
          <div className="flex items-center justify-between gap-3 flex-wrap pt-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <button onClick={() => handleSaveSettings("republish")} disabled={savingSettings || !settingsTitle.trim() || !settingsSlug.trim()}
                className="px-5 py-2.5 rounded-xl text-white text-[15px] font-bold primary-gradient disabled:opacity-60">
                {savingSettings ? "Saving..." : course?.published ? "Save & Republish" : "Save & Publish"}
              </button>
              <button onClick={() => handleSaveSettings("draft")} disabled={savingSettings || !settingsTitle.trim() || !settingsSlug.trim()}
                className="px-4 py-2.5 rounded-xl text-[15px] font-bold border disabled:opacity-60"
                style={{ borderColor: "var(--border)", color: "var(--foreground-secondary)" }}>
                Save as Draft
              </button>
            </div>
            {base === "/admin" && (
              <button onClick={handleDeleteCourse} disabled={deleting}
                className="px-4 py-2.5 rounded-xl text-[15px] font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                style={{ color: "var(--danger)" }}>
                <Trash size={15} weight="bold" /> {deleting ? "Deleting..." : "Delete course"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Where you are in the build. Drops away once the course has content. */}
      {step < 3 && (
        <ol className="flex items-center gap-2 flex-wrap mb-6 text-[13px]" aria-label="Progress">
          {[
            { n: 1, label: "Add a module" },
            { n: 2, label: "Add lessons" },
            { n: 3, label: "Module quiz (optional)" },
          ].map((s) => {
            const done = step > s.n;
            const current = step === s.n;
            return (
              <li key={s.n} className="inline-flex items-center gap-1.5">
                <span
                  className="w-5 h-5 rounded-full inline-flex items-center justify-center text-[13px] font-bold"
                  style={
                    done
                      ? { background: "var(--success-light)", color: "var(--success)" }
                      : current
                        ? { background: "var(--primary)", color: "var(--on-primary)" }
                        : { background: "var(--card-secondary)", color: "var(--foreground-muted)" }
                  }
                >
                  {done ? <CheckCircle size={12} weight="fill" /> : s.n}
                </span>
                <span style={{ color: current ? "var(--foreground)" : "var(--foreground-muted)", fontWeight: current ? 600 : 400 }}>
                  {s.label}
                </span>
                {s.n < 3 && <CaretRight size={11} className="ml-1" style={{ color: "var(--foreground-muted)" }} />}
              </li>
            );
          })}
        </ol>
      )}

      {/* Step 1: no modules yet. One clear thing to do. */}
      {modules.length === 0 ? (
        <div className="card p-8 text-center">
          <div
            className="w-14 h-14 rounded-full mx-auto flex items-center justify-center mb-4"
            style={{ background: "var(--accent-blue-light)", color: "var(--accent-blue)" }}
          >
            <Stack size={22} weight="fill" />
          </div>
          <h2 className="font-bold mb-2" style={{ color: "var(--foreground)" }}>Add your first module</h2>
          <p className="text-[15px] max-w-[46ch] mx-auto mb-6" style={{ color: "var(--foreground-secondary)" }}>
            A module is a group of related lessons, like a chapter. Every course needs at least one
            before you can add lessons.
          </p>
          <div className="max-w-md mx-auto text-left">{moduleForm()}</div>
        </div>
      ) : (
        <>
          <div className="space-y-4 mb-5">
            {modules.map((mod, mi) => {
              const hasLessons = mod.lessons.length > 0;
              const quizOpen = openQuiz === mod.id;

              return (
                <div
                  key={mod.id}
                  className="card overflow-hidden lift"
                  data-lifted={draggedModuleId === mod.id}
                  data-target={dropTarget === mod.id}
                  style={worldStyle(accentAt(mi))}
                  draggable
                  onDragStart={() => setDraggedModuleId(mod.id)}
                  onDragOver={(e) => { if (draggedModuleId && draggedModuleId !== mod.id) { e.preventDefault(); setDropTarget(mod.id); } }}
                  onDrop={() => {
                    if (!draggedModuleId || draggedModuleId === mod.id) return;
                    const fromIdx = modules.findIndex(m => m.id === draggedModuleId);
                    if (fromIdx !== -1) moveModule(fromIdx, mi);
                    setDraggedModuleId(null);
                    setDropTarget(null);
                  }}
                  onDragEnd={() => { setDraggedModuleId(null); setDropTarget(null); }}
                >
                  <div
                    className="flex items-center justify-between gap-3 px-5 py-4 flex-wrap"
                    style={{ background: "var(--tint)" }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="cursor-grab flex-shrink-0" style={{ color: "var(--foreground-muted)" }} title="Drag to reorder module">
                        <DotsSixVertical size={16} weight="bold" />
                      </span>
                      <div
                        className="display w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0 text-white"
                        style={{ background: "var(--deep)" }}
                      >
                        {mi + 1}
                      </div>
                      {editingModuleId === mod.id ? (
                        <div className="flex items-center gap-1.5 flex-1 min-w-[160px]">
                          <input
                            type="text"
                            value={editingModuleTitle}
                            autoFocus
                            onChange={(e) => setEditingModuleTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleRenameModule(mod.id);
                              if (e.key === "Escape") setEditingModuleId(null);
                            }}
                            className="flex-1 px-2.5 py-1 rounded-lg border text-[15px] font-bold"
                            style={inputStyle}
                          />
                          <button type="button" onClick={() => handleRenameModule(mod.id)} className="p-1.5 rounded-lg" style={{ color: "var(--success)" }} aria-label="Save module name">
                            <Check size={14} weight="bold" />
                          </button>
                          <button type="button" onClick={() => setEditingModuleId(null)} className="p-1.5 rounded-lg" style={{ color: "var(--foreground-muted)" }} aria-label="Cancel rename">
                            <X size={14} weight="bold" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="font-extrabold text-lg truncate" style={{ color: "var(--foreground)" }}>
                            {mod.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => { setEditingModuleId(mod.id); setEditingModuleTitle(mod.title); }}
                            aria-label={`Rename module ${mod.title}`}
                            title="Rename module"
                            className="p-1 rounded-md flex-shrink-0"
                            style={{ color: "var(--foreground-muted)" }}
                          >
                            <PencilSimple size={13} />
                          </button>
                        </>
                      )}
                      <span className="text-[13px] flex-shrink-0" style={{ color: "var(--foreground-muted)" }}>
                        <span className="font-mono">{mod.lessons.length}</span> lesson{mod.lessons.length !== 1 ? "s" : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => moveModule(mi, mi - 1)}
                          disabled={mi === 0}
                          aria-label={`Move module ${mod.title} up`}
                          title="Move module up"
                          className="p-1.5 rounded-lg disabled:opacity-30"
                          style={{ color: "var(--foreground-secondary)" }}
                        >
                          <ArrowUp size={13} weight="bold" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveModule(mi, mi + 1)}
                          disabled={mi === modules.length - 1}
                          aria-label={`Move module ${mod.title} down`}
                          title="Move module down"
                          className="p-1.5 rounded-lg disabled:opacity-30"
                          style={{ color: "var(--foreground-secondary)" }}
                        >
                          <ArrowDown size={13} weight="bold" />
                        </button>
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-[13px]" style={{ color: "var(--foreground-secondary)" }}>
                        <span>Drip (d):</span>
                        <input
                          type="number"
                          min={0}
                          max={3650}
                          value={mod.drip_days ?? 0}
                          onChange={(e) => handleDripDaysChange(mod.id, e.target.value)}
                          aria-label={`Drip release days for ${mod.title}`}
                          title="0 = immediate access; N = unlocks N days after enrollment"
                          className="w-14 px-2 py-1 rounded-lg border text-[13px] font-mono text-center"
                          style={inputStyle}
                        />
                      </label>
                      <button
                        onClick={() => handleDeleteModule(mod.id)}
                        aria-label={`Delete module ${mod.title}`}
                        className="text-[13px] px-2 py-1.5 rounded-lg inline-flex items-center gap-1"
                        style={{ color: "var(--danger)" }}
                      >
                        <Trash size={13} /> Delete
                      </button>
                    </div>
                  </div>

                  {hasLessons ? (
                    <div>
                      {mod.lessons.map((lesson, li) => (
                        <div
                          key={lesson.id}
                          draggable
                          onDragStart={(e) => { e.stopPropagation(); setDraggedLesson({ moduleId: mod.id, lessonId: lesson.id }); }}
                          onDragOver={(e) => {
                            if (draggedLesson && draggedLesson.moduleId === mod.id && draggedLesson.lessonId !== lesson.id) {
                              e.preventDefault();
                              e.stopPropagation();
                            }
                          }}
                          onDrop={(e) => {
                            e.stopPropagation();
                            if (!draggedLesson || draggedLesson.moduleId !== mod.id || draggedLesson.lessonId === lesson.id) return;
                            const fromIdx = mod.lessons.findIndex(l => l.id === draggedLesson.lessonId);
                            if (fromIdx !== -1) moveLesson(mod.id, fromIdx, li);
                            setDraggedLesson(null);
                          }}
                          onDragEnd={() => setDraggedLesson(null)}
                          className="flex items-center justify-between gap-3 px-5 py-3"
                          style={{ borderBottom: "1px solid var(--border-light)" }}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="cursor-grab flex-shrink-0" style={{ color: "var(--foreground-muted)" }} title="Drag to reorder lesson">
                              <DotsSixVertical size={14} />
                            </span>
                            <span className="text-[13px] font-mono flex-shrink-0" style={{ color: "var(--foreground-muted)" }}>
                              {li + 1}
                            </span>
                            <span className="text-[15px] font-semibold truncate" style={{ color: "var(--foreground)" }}>
                              {lesson.title}
                            </span>
                            {lesson.drive_file_id || lesson.youtube_video_id ? (
                              <span
                                className="text-[13px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 inline-flex items-center gap-1"
                                style={{ background: "var(--success-light)", color: "var(--success)" }}
                              >
                                <PlayCircle size={11} weight="fill" /> Video
                              </span>
                            ) : (
                              <span
                                className="text-[13px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                                style={{ background: "var(--warning-light)", color: "var(--warning)" }}
                              >
                                No video
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => moveLesson(mod.id, li, li - 1)}
                              disabled={li === 0}
                              aria-label={`Move lesson ${lesson.title} up`}
                              className="p-1 rounded disabled:opacity-25"
                              style={{ color: "var(--foreground-muted)" }}
                            >
                              <ArrowUp size={12} weight="bold" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveLesson(mod.id, li, li + 1)}
                              disabled={li === mod.lessons.length - 1}
                              aria-label={`Move lesson ${lesson.title} down`}
                              className="p-1 rounded disabled:opacity-25"
                              style={{ color: "var(--foreground-muted)" }}
                            >
                              <ArrowDown size={12} weight="bold" />
                            </button>
                            <Link
                              href={`${base}/courses/${courseId}/lessons/${lesson.id}`}
                              className="text-[13px] font-bold ml-1"
                              style={{ color: "var(--primary)" }}
                            >
                              Edit
                            </Link>
                            <button
                              onClick={() => handleDeleteLesson(lesson.id)}
                              className="text-[13px]"
                              style={{ color: "var(--foreground-muted)" }}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}

                      <div className="px-5 py-3 flex items-center gap-2 flex-wrap">
                        <input
                          type="text"
                          value={quickLessonTitles[mod.id] || ""}
                          onChange={(e) => setQuickLessonTitles(prev => ({ ...prev, [mod.id]: e.target.value }))}
                          onKeyDown={(e) => e.key === "Enter" && handleQuickAddLesson(mod.id)}
                          placeholder="Quick-add lesson title (press Enter)…"
                          className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border text-[13px]"
                          style={inputStyle}
                        />
                        <button
                          type="button"
                          onClick={() => handleQuickAddLesson(mod.id)}
                          disabled={addingQuickLesson === mod.id || !(quickLessonTitles[mod.id] || "").trim()}
                          className="px-3 py-1.5 rounded-lg text-[13px] font-bold text-white primary-gradient disabled:opacity-40"
                        >
                          {addingQuickLesson === mod.id ? "Adding…" : "Quick add"}
                        </button>
                        <Link
                          href={`${base}/courses/${courseId}/lessons/new?moduleId=${mod.id}`}
                          className="text-[13px] font-bold inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border"
                          style={{ borderColor: "var(--border)", color: "var(--primary)" }}
                        >
                          <Plus size={12} weight="bold" /> Full editor
                        </Link>
                      </div>
                    </div>
                  ) : (
                    /* Step 2: the module exists but is empty. The lesson is the only thing to do. */
                    <div className="px-5 py-7 text-center">
                      <p className="text-[15px] mb-4" style={{ color: "var(--foreground-secondary)" }}>
                        This module has no lessons yet.
                      </p>
                      <Link
                        href={`${base}/courses/${courseId}/lessons/new?moduleId=${mod.id}`}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[15px] font-bold primary-gradient"
                      >
                        <Plus size={15} weight="bold" /> Add the first lesson
                      </Link>
                    </div>
                  )}

                  <div className="px-5 py-4" style={{ borderTop: "1px solid var(--border)" }}>
                    <ResourceList
                      label="Module resources"
                      prefix={`modules/${mod.id}`}
                      moduleId={mod.id}
                      resources={mod.resources}
                      onChange={(resources) => handleModuleResourcesChange(mod.id, resources)}
                    />
                  </div>

                  {/* Step 3: only once the module has something to test. */}
                  <div style={{ borderTop: "1px solid var(--border)" }}>
                    {hasLessons ? (
                      <>
                        <button
                          onClick={() => setOpenQuiz(quizOpen ? null : mod.id)}
                          aria-expanded={quizOpen}
                          className="w-full flex items-center justify-between gap-3 px-5 py-3 text-left"
                          style={{ color: "var(--foreground-secondary)" }}
                        >
                          <span className="inline-flex items-center gap-2 text-[15px] font-semibold">
                            <Notebook size={15} weight="fill" />
                            Module quiz
                            <span className="text-[13px]" style={{ color: "var(--foreground-muted)" }}>optional</span>
                          </span>
                          {quizOpen
                            ? <CaretDown size={14} weight="bold" />
                            : <CaretRight size={14} weight="bold" />}
                        </button>
                        {quizOpen && (
                          <div className="px-5 pb-5">
                            <AssessmentBuilder moduleId={mod.id} moduleTitle={mod.title} />
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="px-5 py-3 text-[13px]" style={{ color: "var(--foreground-muted)" }}>
                        Module quiz becomes available once this module has a lesson.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Adding more modules is secondary once one exists. */}
          {showModuleForm ? (
            <div className="card p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-[15px]" style={{ color: "var(--foreground)" }}>New module</h3>
                <button
                  onClick={() => { setShowModuleForm(false); setNewModuleTitle(""); }}
                  className="text-[13px]"
                  style={{ color: "var(--foreground-muted)" }}
                >
                  Cancel
                </button>
              </div>
              {moduleForm(true)}
            </div>
          ) : (
            <button
              onClick={() => setShowModuleForm(true)}
              className="w-full py-3 rounded-xl border border-dashed text-[15px] font-bold inline-flex items-center justify-center gap-2"
              style={{ borderColor: "var(--border)", color: "var(--foreground-secondary)" }}
            >
              <Plus size={15} weight="bold" /> Add another module
            </button>
          )}

          {totalLessons > 0 && (
            <div
              className="mt-8 pt-6 flex items-center justify-between gap-4 flex-wrap"
              style={{ borderTop: "1px solid var(--border-light)" }}
            >
              <p className="text-[15px]" style={{ color: "var(--foreground-secondary)" }}>
                {course?.published
                  ? "This course is live for learners."
                  : "This course is still a draft - learners can't see it yet."}
              </p>
              <div className="flex items-center gap-3 flex-wrap">
                {course && (
                <PublishButton
                courseId={courseId}
                title={course.title}
                published={course.published}
                onChange={(published) => setCourse((prev: any) => ({ ...prev, published }))}
              />
                )}
                <Link
                  href={`${base}/courses/${courseId}`}
                  className="text-[15px] font-bold inline-flex items-center gap-1.5"
                  style={{ color: "var(--primary)" }}
                >
                  Course details <ArrowRight size={14} weight="bold" />
                </Link>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
