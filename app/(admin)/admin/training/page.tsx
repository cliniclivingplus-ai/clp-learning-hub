"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useStaffBasePath } from "@/lib/useStaffBasePath";
import { createClient } from "@/lib/supabase/client";
import { accentAt, worldStyle } from "@/lib/categoryColor";
import ProgressBar from "@/components/ui/ProgressBar";
import {
  Check, MagnifyingGlass, PencilSimple, Play, PlayCircle, Plus, Trash, VideoCameraSlash, X,
} from "@phosphor-icons/react";

type Lesson = { id: string; title: string; order: number; hasVideo: boolean };
type Row = Lesson & { moduleTitle?: string };
type Module = { id: string; title: string; order: number; lessons: Lesson[] };

export default function TrainingPage() {
  const base = useStaffBasePath();
  const supabase = createClient();

  const [modules, setModules] = useState<Module[]>([]);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  // Watching is the everyday use, so adding, editing and deleting stay out of
  // sight until someone asks for them.
  const [managing, setManaging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showModuleForm, setShowModuleForm] = useState(false);
  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [addingModule, setAddingModule] = useState(false);

  // Delete asks for a second click rather than a native confirm() dialog -
  // some browsers and embedded webviews block or auto-dismiss those, which
  // looks indistinguishable from the button doing nothing. Arming resets on
  // its own after a few seconds so a stray click cannot delete anything.
  const [armedForDelete, setArmedForDelete] = useState<string | null>(null);
  const askToDelete = (id: string) => {
    if (armedForDelete === id) {
      setArmedForDelete(null);
      return true;
    }
    setArmedForDelete(id);
    setTimeout(() => setArmedForDelete((current) => (current === id ? null : current)), 4000);
    return false;
  };

  const fetchData = async () => {
    // Falls back to the older columns if migration 027 (bunny_video_id) has
    // not been applied to this database yet.
    const withBunny = await supabase
      .from("training_modules")
      .select("id, title, order, training_lessons(id, title, order, drive_file_id, bunny_video_id)")
      .order("order");
    const mods: any[] | null = !withBunny.error
      ? withBunny.data
      : (await supabase
          .from("training_modules")
          .select("id, title, order, training_lessons(id, title, order, drive_file_id)")
          .order("order")).data;

    const sorted = (mods || []).map((m: any) => ({
      ...m,
      lessons: (m.training_lessons || [])
        .map((l: any) => ({ id: l.id, title: l.title, order: l.order, hasVideo: Boolean(l.bunny_video_id || l.drive_file_id) }))
        .sort((a: Lesson, b: Lesson) => a.order - b.order),
    }));
    setModules(sorted);

    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: patient } = await supabase.from("patients").select("id").eq("auth_user_id", user.id).maybeSingle();
      if (patient) {
        const { data: progress } = await supabase.from("training_progress").select("lesson_id").eq("patient_id", patient.id);
        setCompletedIds(new Set((progress || []).map((p: any) => p.lesson_id)));
      }
    }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  /** Runs a change, then reloads. Returns false and says why if it failed. */
  const change = async (url: string, init: RequestInit) => {
    setError(null);
    const res = await fetch(url, init).catch(() => null);
    if (!res?.ok) {
      const data = await res?.json().catch(() => null);
      setError(data?.message || "That did not save. Please try again.");
      return false;
    }
    await fetchData();
    return true;
  };

  const handleAddModule = async () => {
    if (!newModuleTitle.trim()) return;
    setAddingModule(true);
    const ok = await change("/api/training/modules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newModuleTitle }),
    });
    setAddingModule(false);
    if (!ok) return;
    setNewModuleTitle("");
    setShowModuleForm(false);
  };

  const handleDeleteModule = (id: string) => {
    if (askToDelete("module:" + id)) change(`/api/training/modules/${id}`, { method: "DELETE" });
  };

  const handleDeleteLesson = (id: string) => {
    if (askToDelete("lesson:" + id)) change(`/api/training/lessons/${id}`, { method: "DELETE" });
  };

  const totalLessons = modules.reduce((acc, m) => acc + m.lessons.length, 0);
  const totalDone = modules.reduce((acc, m) => acc + m.lessons.filter((l) => completedIds.has(l.id)).length, 0);

  const pct = totalLessons > 0 ? Math.round((totalDone / totalLessons) * 100) : 0;

  // The first unwatched lesson that can actually be watched.
  const allRows: Row[] = modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleTitle: m.title })));
  const next = allRows.find((l) => l.hasVideo && !completedIds.has(l.id)) ?? null;

  // Open on the topic of the next lesson until someone picks another.
  const picked = modules.findIndex((m) => m.id === selectedId);
  const upNext = modules.findIndex((m) => m.lessons.some((l) => l.id === next?.id));
  const selectedIndex = picked >= 0 ? picked : Math.max(0, upNext);
  const selected = modules[selectedIndex] ?? null;
  const term = search.trim().toLowerCase();
  const rows: Row[] = term
    ? allRows.filter((l) => `${l.title} ${l.moduleTitle}`.toLowerCase().includes(term))
    : selected?.lessons ?? [];

  if (loading) {
    return (
      <div className="p-5 sm:p-8 max-w-5xl mx-auto space-y-5" aria-busy="true" aria-label="Loading training">
        <div className="skeleton h-9 w-56 rounded-lg" />
        <div className="skeleton h-28 rounded-2xl" />
        <div className="skeleton h-80 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="p-5 sm:p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-4 flex-wrap mb-5">
        <div>
          <h1 className="text-2xl md:text-3xl">Staff Training</h1>
          <p className="text-[15px] mt-1" style={{ color: "var(--foreground-secondary)" }}>
            How we use our own tools. Only staff can see this.
          </p>
        </div>
        <button
          onClick={() => { setManaging(!managing); setShowModuleForm(false); }}
          aria-pressed={managing}
          className="px-4 py-2 rounded-xl text-[15px] font-bold border inline-flex items-center gap-2"
          style={managing
            ? { background: "var(--primary-light)", borderColor: "var(--primary)", color: "var(--primary)" }
            : { background: "var(--card)", borderColor: "var(--border)" }}
        >
          {managing ? <Check size={16} weight="bold" /> : <PencilSimple size={16} weight="bold" />}
          {managing ? "Done" : "Manage"}
        </button>
      </div>

      {error && (
        <p role="alert" className="mb-4 px-4 py-3 rounded-xl text-[15px] font-bold" style={{ background: "var(--danger-light)", color: "var(--danger)" }}>
          {error}
        </p>
      )}

      {totalLessons > 0 && (
        <section className="ink-surface rounded-[22px] px-5 py-5 sm:px-7 mb-6 flex items-center gap-x-8 gap-y-4 flex-wrap">
          <div className="flex-1 min-w-60">
            <p className="text-[15px] font-bold" style={{ color: "var(--on-ink-muted)" }}>
              {next ? `${totalDone > 0 ? "Up next" : "Start here"}, ${next.moduleTitle}` : "Nothing left to watch"}
            </p>
            <h2 className="text-xl sm:text-2xl mt-0.5 leading-tight">{next ? next.title : "You are all caught up"}</h2>
            <div className="flex items-center gap-3 mt-3">
              <ProgressBar pct={pct} label="Training watched" onInk className="flex-1 max-w-64" />
              <span className="text-[13px] font-bold whitespace-nowrap">{totalDone} of {totalLessons} watched</span>
            </div>
          </div>
          {next && (
            <Link href={`${base}/training/${next.id}`} className="btn-highlight inline-flex items-center gap-2 px-6 py-3 rounded-xl">
              <Play size={18} weight="fill" /> Watch
            </Link>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[15rem_minmax(0,1fr)] gap-5 items-start">
        <div className="min-w-0">
          <div className="relative mb-3">
            <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "var(--foreground-muted)" }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search lessons"
              aria-label="Search training lessons"
              className="w-full pl-9 pr-9 py-2 rounded-lg text-[15px] border"
              style={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--foreground)" }}
            />
            {search && (
              <button onClick={() => setSearch("")} aria-label="Clear search" className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1" style={{ color: "var(--foreground-muted)" }}>
                <X size={14} weight="bold" />
              </button>
            )}
          </div>

          {/* A list beside the lessons on wide screens, a swipeable row on phones. */}
          <nav aria-label="Training topics" className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            {modules.map((mod, i) => {
              const active = !term && mod.id === selected?.id;
              const done = mod.lessons.filter((l) => completedIds.has(l.id)).length;
              const finished = mod.lessons.length > 0 && done === mod.lessons.length;
              return (
                <button
                  key={mod.id}
                  onClick={() => { setSelectedId(mod.id); setSearch(""); }}
                  aria-current={active ? "true" : undefined}
                  className="flex items-center gap-3 p-2 pr-3 rounded-xl text-left flex-shrink-0 w-52 lg:w-full hover:bg-card-secondary border-2"
                  style={{
                    ...worldStyle(accentAt(i)),
                    background: active ? "var(--card)" : undefined,
                    borderColor: active ? "var(--deep)" : "transparent",
                  }}
                >
                  <span className="display w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 text-white" style={{ background: "var(--deep)" }}>
                    {finished ? <Check size={18} weight="bold" /> : i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[15px] font-bold leading-snug">{mod.title}</span>
                    <span className="block text-[13px]" style={{ color: "var(--foreground-muted)" }}>
                      {mod.lessons.length === 0 ? "No lessons yet" : `${done} of ${mod.lessons.length} watched`}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>

          {managing && (showModuleForm ? (
            <form className="card p-3 mt-3" onSubmit={(e) => { e.preventDefault(); handleAddModule(); }}>
              <input
                autoFocus
                value={newModuleTitle}
                onChange={(e) => setNewModuleTitle(e.target.value)}
                placeholder="e.g. Using Calendly"
                aria-label="New topic name"
                className="w-full px-3 py-2 rounded-lg border text-[15px] mb-3"
                style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }}
              />
              <div className="flex gap-2">
                <button type="submit" disabled={addingModule || !newModuleTitle.trim()} className="px-3 py-1.5 rounded-lg text-[15px] primary-gradient disabled:opacity-60">
                  {addingModule ? "Adding..." : "Add topic"}
                </button>
                <button type="button" onClick={() => setShowModuleForm(false)} className="px-3 py-1.5 rounded-lg text-[15px] font-bold">Cancel</button>
              </div>
            </form>
          ) : (
            <button
              onClick={() => setShowModuleForm(true)}
              className="w-full mt-3 py-2.5 rounded-xl text-[15px] font-bold border-2 border-dashed inline-flex items-center justify-center gap-1.5"
              style={{ borderColor: "var(--border)", color: "var(--foreground-secondary)" }}
            >
              <Plus size={14} weight="bold" /> Add topic
            </button>
          ))}
        </div>

        <section className="card overflow-hidden min-w-0" style={worldStyle(accentAt(selectedIndex))}>
          <div className="px-5 py-4 flex items-center justify-between gap-3 flex-wrap" style={{ background: term ? "var(--card-secondary)" : "var(--tint)" }}>
            <h2 className="text-lg">
              {term ? `${rows.length} result${rows.length !== 1 ? "s" : ""} for "${search.trim()}"` : selected?.title ?? "No topics yet"}
            </h2>
            {managing && !term && selected && (
              <div className="flex items-center gap-2">
                <Link href={`${base}/training/new?moduleId=${selected.id}`} className="px-3 py-1.5 rounded-lg text-[13px] font-bold inline-flex items-center gap-1.5" style={{ background: "var(--card)" }}>
                  <Plus size={13} weight="bold" /> Add lesson
                </Link>
                <button
                  onClick={() => handleDeleteModule(selected.id)}
                  className="px-3 py-1.5 rounded-lg text-[13px] font-bold inline-flex items-center gap-1.5"
                  style={armedForDelete === "module:" + selected.id
                    ? { background: "var(--deep-rose)", color: "white" }
                    : { background: "var(--card)", color: "var(--danger)" }}
                >
                  <Trash size={14} weight="bold" />
                  {armedForDelete === "module:" + selected.id
                    ? `Delete topic and ${selected.lessons.length} lesson${selected.lessons.length !== 1 ? "s" : ""}?`
                    : "Delete topic"}
                </button>
              </div>
            )}
          </div>

          {rows.length === 0 && (
            <p className="px-5 py-8 text-[15px]" style={{ color: "var(--foreground-secondary)" }}>
              {term
                ? "Try a shorter word, or pick a topic instead."
                : modules.length === 0
                  ? "Press Manage, then Add topic to start the training library."
                  : "No lessons here yet. Press Manage, then Add lesson."}
            </p>
          )}

          <ul>
            {rows.map((lesson) => {
              const done = completedIds.has(lesson.id);
              const armed = armedForDelete === "lesson:" + lesson.id;
              return (
                <li key={lesson.id} className="flex items-center gap-2 pr-3 border-t hover:bg-card-secondary" style={{ borderColor: "var(--border-light)" }}>
                  <Link href={`${base}/training/${lesson.id}`} className="flex items-center gap-3.5 pl-5 py-2.5 min-w-0 flex-1">
                    <span
                      className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                      style={done
                        ? { background: "var(--deep)", color: "white" }
                        : lesson.hasVideo
                          ? { background: "var(--tint)", color: "var(--world-text)" }
                          : { background: "var(--card-secondary)", color: "var(--foreground-muted)" }}
                    >
                      {done ? <Check size={16} weight="bold" /> : lesson.hasVideo ? <PlayCircle size={20} weight="fill" /> : <VideoCameraSlash size={16} />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[15px] font-semibold leading-snug">{lesson.title}</span>
                      {(term || done || !lesson.hasVideo) && (
                        <span className="block text-[13px]" style={{ color: "var(--foreground-muted)" }}>
                          {[term && lesson.moduleTitle, done ? "Watched" : !lesson.hasVideo && "Video not added yet"].filter(Boolean).join(", ")}
                        </span>
                      )}
                    </span>
                  </Link>
                  {managing && (
                    <>
                      <Link href={`${base}/training/${lesson.id}/edit`} aria-label={`Edit ${lesson.title}`} className="p-2 rounded-lg" style={{ color: "var(--foreground-secondary)" }}>
                        <PencilSimple size={17} />
                      </Link>
                      <button
                        onClick={() => handleDeleteLesson(lesson.id)}
                        aria-label={armed ? `Confirm deleting ${lesson.title}` : `Delete ${lesson.title}`}
                        className="p-2 rounded-lg text-[13px] font-bold inline-flex items-center gap-1"
                        style={armed ? { background: "var(--deep-rose)", color: "white" } : { color: "var(--danger)" }}
                      >
                        <Trash size={17} />{armed && "Delete?"}
                      </button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
