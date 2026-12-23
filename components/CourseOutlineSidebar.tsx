"use client";
import { useState } from "react";
import Link from "next/link";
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
      <div className="p-4 border-b" style={{ borderColor: "var(--border)" }}>
        <Link
          href={`/learn/${courseSlug}`}
          className="text-sm font-semibold line-clamp-2 hover:underline"
          style={{ color: "var(--foreground)" }}
        >
          {courseTitle}
        </Link>
        <div className="mt-3">
          <div className="flex justify-between text-xs mb-1" style={{ color: "var(--foreground-muted)" }}>
            <span>{completedCount} of {totalLessons} completed</span>
            <span className="font-mono font-semibold">{pct}%</span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--primary-light)" }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${pct}%`, background: pct === 100 ? "var(--success)" : "var(--primary)" }}
            />
          </div>
        </div>
      </div>

      <div className="overflow-y-auto flex-1 divide-y" style={{ borderColor: "var(--border-light)" }}>
        {modules.map((mod, mi) => {
          const isOpen = openModules.has(mod.id);
          const modDone = mod.lessons.filter((l) => l.completed).length;
          return (
            <div key={mod.id}>
              <button
                type="button"
                onClick={() => toggleModule(mod.id)}
                className="w-full px-4 py-3 flex items-center gap-2.5 text-left transition-colors"
                style={{ background: "var(--card-secondary)" }}
              >
                <span style={{ color: "var(--foreground-muted)" }}>
                  {isOpen ? <CaretDown size={13} weight="bold" /> : <CaretRight size={13} weight="bold" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold truncate" style={{ color: "var(--foreground)" }}>
                    {mi + 1}. {mod.title}
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: mod.locked ? "var(--warning)" : "var(--foreground-muted)" }}>
                    {mod.locked
                      ? `Unlocks in ${mod.daysRemaining}d (${mod.unlockDateLabel})`
                      : `${modDone}/${mod.lessons.length} lessons`}
                  </div>
                </div>
                {mod.locked && <Lock size={13} weight="bold" style={{ color: "var(--warning)" }} />}
              </button>

              {isOpen && (
                <div>
                  {mod.lessons.map((les) => {
                    const isCurrent = les.id === currentLessonId;
                    if (mod.locked) {
                      return (
                        <div
                          key={les.id}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-xs cursor-not-allowed"
                          style={{ color: "var(--foreground-muted)", borderTop: "1px solid var(--border-light)" }}
                        >
                          <Lock size={12} className="flex-shrink-0" />
                          <span className="truncate flex-1">{les.title}</span>
                        </div>
                      );
                    }
                    return (
                      <Link
                        key={les.id}
                        href={`/learn/${courseSlug}/${les.slug}`}
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-xs transition-colors"
                        style={{
                          borderTop: "1px solid var(--border-light)",
                          background: isCurrent ? "var(--primary-light)" : "transparent",
                          color: isCurrent ? "var(--primary)" : les.completed ? "var(--foreground-secondary)" : "var(--foreground)",
                          fontWeight: isCurrent ? 600 : 400,
                        }}
                      >
                        <span
                          className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0"
                          style={{
                            background: les.completed
                              ? "var(--success-light)"
                              : isCurrent
                                ? "var(--primary)"
                                : "var(--card-secondary)",
                            color: les.completed
                              ? "var(--success)"
                              : isCurrent
                                ? "#fff"
                                : "var(--foreground-muted)",
                          }}
                        >
                          {les.completed ? (
                            <Check size={10} weight="bold" />
                          ) : les.hasVideo ? (
                            <PlayCircle size={11} weight="fill" />
                          ) : les.hasAudio ? (
                            <SpeakerHigh size={10} weight="fill" />
                          ) : (
                            <FileText size={10} />
                          )}
                        </span>
                        <span className="truncate flex-1">{les.title}</span>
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
      <div className="lg:hidden mb-4">
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl border text-sm font-semibold"
          style={{ borderColor: "var(--border)", background: "var(--card)", color: "var(--foreground)" }}
        >
          <span className="inline-flex items-center gap-2">
            <ListBullets size={16} weight="bold" style={{ color: "var(--primary)" }} />
            Course Outline ({completedCount}/{totalLessons})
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
      <aside className="hidden lg:block w-80 flex-shrink-0">
        <div className="card overflow-hidden sticky top-6 max-h-[calc(100vh-3rem)] flex flex-col">
          {content}
        </div>
      </aside>
    </>
  );
}
