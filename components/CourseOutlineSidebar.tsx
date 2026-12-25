"use client";
import { useState } from "react";
import Link from "next/link";
import ProgressBar from "@/components/ui/ProgressBar";
import {
  Check, Lock, PlayCircle, SpeakerHigh, CaretDown, CaretRight,
  ListBullets, X, FileText,
} from "@phosphor-icons/react";

export interface SidebarLesson {
  id: string;
  title: string;
  slug: string;
  hasVideo: boolean;
  hasAudio: boolean;
  completed: boolean;
}

export interface SidebarModule {
  id: string;
  title: string;
  locked: boolean;
  daysRemaining: number;
  unlockDateLabel: string;
  lessons: SidebarLesson[];
}

interface CourseOutlineSidebarProps {
  courseTitle: string;
  courseSlug: string;
  currentLessonId: string;
  modules: SidebarModule[];
  completedCount: number;
  totalLessons: number;
}

export default function CourseOutlineSidebar({
  courseTitle,
  courseSlug,
  currentLessonId,
  modules,
  completedCount,
  totalLessons,
}: CourseOutlineSidebarProps) {
  // Auto-expand the module containing the current lesson (and keep others collapsible)
  const initialOpen = new Set(
    modules
      .filter((m) => m.lessons.some((l) => l.id === currentLessonId))
      .map((m) => m.id)
  );
  const [openModules, setOpenModules] = useState<Set<string>>(initialOpen);
  const [mobileOpen, setMobileOpen] = useState(false);

  const pct = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  const toggleModule = (id: string) => {
    setOpenModules((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const content = (
    <div className="flex flex-col h-full">
      <div className="p-5 world-surface">
        <Link
          href={`/learn/${courseSlug}`}
          className="display text-base leading-snug line-clamp-2 hover:underline"
        >
          {courseTitle}
        </Link>
        <div className="mt-3">
          <ProgressBar pct={pct} label="Course progress" onInk />
          <p className="text-[13px] mt-2">{completedCount} of {totalLessons} lessons done</p>
        </div>
      </div>

      <div className="overflow-y-auto flex-1">
        {modules.map((mod, mi) => {
          const isOpen = openModules.has(mod.id);
          const modDone = mod.lessons.filter((l) => l.completed).length;
          return (
            <div key={mod.id} className={mi > 0 ? "border-t" : ""} style={{ borderColor: "var(--border-light)" }}>
              <button
                type="button"
                onClick={() => toggleModule(mod.id)}
                className="w-full px-4 py-3 flex items-center gap-2.5 text-left transition-colors"
              >
                <span className="w-8 h-8 rounded-lg text-sm font-semibold flex items-center justify-center flex-shrink-0" style={{ background: "var(--tint)", color: "var(--world-text)" }}>
                  {mi + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] leading-snug font-extrabold" style={{ color: "var(--foreground)" }}>
                    {mod.title}
                  </div>
                  <div className="text-[13px] mt-0.5" style={{ color: mod.locked ? "var(--warning)" : "var(--foreground-muted)" }}>
                    {mod.locked
                      ? `Unlocks in ${mod.daysRemaining}d (${mod.unlockDateLabel})`
                      : `${modDone}/${mod.lessons.length} lessons`}
                  </div>
                </div>
                {mod.locked && <Lock size={15} weight="fill" style={{ color: "var(--warning)" }} />}
                {isOpen ? <CaretDown size={15} weight="bold" /> : <CaretRight size={15} weight="bold" />}
              </button>

              {isOpen && (
                <div>
                  {mod.lessons.map((les) => {
                    const isCurrent = les.id === currentLessonId;
                    if (mod.locked) {
                      return (
                        <div
                          key={les.id}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-sm cursor-not-allowed"
                          style={{ color: "var(--foreground-muted)", borderTop: "1px solid var(--border-light)" }}
                        >
                          <Lock size={12} className="flex-shrink-0" />
                          <span className="flex-1 leading-snug">{les.title}</span>
                        </div>
                      );
                    }
                    return (
                      <Link
                        key={les.id}
                        href={`/learn/${courseSlug}/${les.slug}`}
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors"
                        style={{
                          borderTop: "1px solid var(--border-light)",
                          background: isCurrent ? "var(--tint)" : "transparent",
                          color: isCurrent ? "var(--world-text)" : les.completed ? "var(--foreground-secondary)" : "var(--foreground)",
                          fontWeight: isCurrent ? 600 : 500,
                        }}
                      >
                        <span
                          className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                          style={{
                            background: les.completed || isCurrent ? "var(--deep)" : "var(--tint)",
                            color: les.completed || isCurrent ? "white" : "var(--world-text)",
                          }}
                        >
                          {les.completed ? (
                            <Check size={14} weight="bold" />
                          ) : les.hasVideo ? (
                            <PlayCircle size={16} weight="fill" />
                          ) : les.hasAudio ? (
                            <SpeakerHigh size={14} weight="fill" />
                          ) : (
                            <FileText size={14} />
                          )}
                        </span>
                        <span className="flex-1 leading-snug">{les.title}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile outline toggle button */}
      <div className="lg:hidden w-full mb-4">
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl border text-[15px] font-bold"
          style={{ borderColor: "var(--border)", background: "var(--card)", color: "var(--foreground)" }}
        >
          <span className="inline-flex items-center gap-2">
            <ListBullets size={16} weight="bold" style={{ color: "var(--primary)" }} />
            Course outline ({completedCount}/{totalLessons})
          </span>
          {mobileOpen ? <X size={15} weight="bold" /> : <CaretDown size={15} weight="bold" />}
        </button>
        {mobileOpen && (
          <div className="card mt-2 overflow-hidden max-h-[60vh] flex flex-col">
            {content}
          </div>
        )}
      </div>

      {/* Desktop sticky sidebar */}
      <aside className="hidden lg:block w-80 flex-shrink-0 self-stretch">
        <div className="card overflow-hidden sticky top-20 max-h-[calc(100vh-6.5rem)] flex flex-col">
          {content}
        </div>
      </aside>
    </>
  );
}
