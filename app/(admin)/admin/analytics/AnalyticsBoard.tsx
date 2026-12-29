"use client";
import { useMemo, useState } from "react";
import {
  MagnifyingGlass, WarningCircle, CheckCircle, Clock, Lock,
  CaretDown, CaretRight, DownloadSimple, Fire, BookOpen, Exam,
} from "@phosphor-icons/react";

export interface LearnerTestAttempt {
  id: string;
  kind: "quiz" | "assessment";
  title: string;
  courseId: string;
  courseTitle: string;
  attemptNumber: number;
  score: number;
  total: number;
  pct: number;
  passed: boolean;
  attemptedAt: string;
}

export type EnrollmentStatusCategory =
  | "stuck"
  | "on_track"
  | "not_started"
  | "waiting_drip"
  | "completed";

export interface LearnerCourseProgress {
  enrollmentId: string;
  courseId: string;
  courseTitle: string;
  enrolledAt: string;
  completedLessons: number;
  totalLessons: number;
  pct: number;
  statusCategory: EnrollmentStatusCategory;
  stuckReason: string | null;
  currentModuleTitle: string | null;
  currentLessonTitle: string | null;
  lastActivityAt: string | null;
  daysSinceActivity: number;
  dripUnlockDays: number | null;
  alerts: string[];
}

export interface LearnerAnalyticsRow {
  patientId: string;
  name: string;
  email: string;
  accessType: string;
  lastActivityAt: string | null;
  daysSinceActivity: number | null;
  avgPct: number;
  hasStuck: boolean;
  overallStatus: EnrollmentStatusCategory;
  courses: LearnerCourseProgress[];
  testHistory: LearnerTestAttempt[];
}

export interface CourseBottleneck {
  courseId: string;
  courseTitle: string;
  enrolledCount: number;
  completedCount: number;
  stuckCount: number;
  avgPct: number;
  topDropOffLesson: string | null;
  topDropOffCount: number;
}

interface AnalyticsBoardProps {
  learners: LearnerAnalyticsRow[];
  courseBottlenecks: CourseBottleneck[];
}

const STATUS_META: Record<
  EnrollmentStatusCategory,
  { label: string; bg: string; color: string }
> = {
  stuck: { label: "Needs attention", bg: "var(--danger-light)", color: "var(--danger)" },
  on_track: { label: "On track", bg: "var(--primary-light)", color: "var(--primary)" },
  not_started: { label: "Not started", bg: "var(--warning-light)", color: "var(--warning)" },
  waiting_drip: { label: "Waiting on drip", bg: "var(--card-secondary)", color: "var(--foreground-secondary)" },
  completed: { label: "Completed", bg: "var(--success-light)", color: "var(--success)" },
};

function formatRelativeDate(iso: string | null): string {
  if (!iso) return "No activity yet";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "—";
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  const label = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  if (days <= 0) return `Today (${label})`;
  if (days === 1) return `Yesterday (${label})`;
  return `${days}d ago (${label})`;
}

export default function AnalyticsBoard({ learners, courseBottlenecks }: AnalyticsBoardProps) {
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | EnrollmentStatusCategory>("ALL");
  // Auto-expand learners who are stuck so admins immediately see where they are stuck
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(learners.filter((l) => l.hasStuck).slice(0, 6).map((l) => l.patientId))
  );

  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return learners.filter((l) => {
      if (q && !l.name.toLowerCase().includes(q) && !l.email.toLowerCase().includes(q)) {
        return false;
      }
      const relevantCourses =
        courseFilter === "ALL"
          ? l.courses
          : l.courses.filter((c) => c.courseId === courseFilter);
      if (courseFilter !== "ALL" && relevantCourses.length === 0) return false;

      if (statusFilter !== "ALL") {
        if (!relevantCourses.some((c) => c.statusCategory === statusFilter)) return false;
      }
      return true;
    });
  }, [learners, search, courseFilter, statusFilter]);

  const counts = useMemo(() => {
    const c = { ALL: learners.length, stuck: 0, on_track: 0, not_started: 0, waiting_drip: 0, completed: 0 };
    for (const l of learners) {
      if (l.courses.some((x) => x.statusCategory === "stuck")) c.stuck++;
      if (l.courses.some((x) => x.statusCategory === "on_track")) c.on_track++;
      if (l.courses.some((x) => x.statusCategory === "not_started")) c.not_started++;
      if (l.courses.some((x) => x.statusCategory === "waiting_drip")) c.waiting_drip++;
      if (l.courses.some((x) => x.statusCategory === "completed")) c.completed++;
    }
    return c;
  }, [learners]);

  const exportCsv = () => {
    const rows = [
      ["Learner", "Email", "Course", "Progress %", "Lessons Done", "Total Lessons", "Tests Taken", "Tests Passed", "Latest Test %", "Status", "Current / Stuck Lesson", "Reason / Alert", "Last Activity"],
    ];
    for (const l of filtered) {
      for (const c of l.courses) {
        if (courseFilter !== "ALL" && c.courseId !== courseFilter) continue;
        if (statusFilter !== "ALL" && c.statusCategory !== statusFilter) continue;
        const cTests = l.testHistory.filter((t) => t.courseId === c.courseId);
        const passedTests = cTests.filter((t) => t.passed).length;
        const latestTestPct = cTests.length > 0 ? `${cTests[0].pct}%` : "—";
        rows.push([
          l.name,
          l.email,
          c.courseTitle,
          String(c.pct),
          String(c.completedLessons),
          String(c.totalLessons),
          String(cTests.length),
          String(passedTests),
          latestTestPct,
          STATUS_META[c.statusCategory].label,
          c.currentLessonTitle ? `${c.currentModuleTitle} -> ${c.currentLessonTitle}` : "—",
          c.stuckReason || c.alerts.join("; ") || "—",
          c.lastActivityAt ? new Date(c.lastActivityAt).toISOString().slice(0, 10) : "Never",
        ]);
      }
    }
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clp-learner-progress-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Course Bottlenecks ("Where Most Learners Stop") */}
      <section className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b flex items-center justify-between gap-2" style={{ borderColor: "var(--border)" }}>
          <div>
            <h2 className="text-base font-bold" style={{ color: "var(--foreground)" }}>
              Course Drop-Off &amp; Bottlenecks
            </h2>
            <p className="text-xs mt-0.5" style={{ color: "var(--foreground-secondary)" }}>
              Shows where active learners are currently paused or stuck in each course
            </p>
          </div>
        </div>
        <div className="divide-y divide-[var(--border-light)]" style={{ borderColor: "var(--border-light)" }}>
          {courseBottlenecks.map((cb) => (
            <div key={cb.courseId} className="px-5 py-3.5 flex items-center justify-between gap-4 flex-wrap">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-sm" style={{ color: "var(--foreground)" }}>
                    {cb.courseTitle}
                  </span>
                  {cb.stuckCount > 0 && (
                    <span
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                      style={{ background: "var(--danger-light)", color: "var(--danger)" }}
                    >
                      {cb.stuckCount} stuck
                    </span>
                  )}
                </div>
                <div className="text-xs mt-1 flex items-center gap-3 flex-wrap" style={{ color: "var(--foreground-secondary)" }}>
                  <span>{cb.enrolledCount} enrolled · {cb.completedCount} completed · Avg {cb.avgPct}%</span>
                  {cb.topDropOffLesson && (
                    <span className="inline-flex items-center gap-1 font-medium" style={{ color: "var(--warning)" }}>
                      <Fire size={12} weight="fill" />
                      Top stop point: <strong style={{ color: "var(--foreground)" }}>{cb.topDropOffLesson}</strong> ({cb.topDropOffCount} learner{cb.topDropOffCount !== 1 ? "s" : ""})
                    </span>
                  )}
                </div>
              </div>
              <div className="w-28 flex-shrink-0">
                <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--card-secondary)" }}>
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${cb.avgPct}%`, background: "var(--primary)" }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Filters & Search */}
      <section className="space-y-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative flex-1 min-w-[220px]">
            <MagnifyingGlass size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: "var(--foreground-muted)" }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search learner name or email…"
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border text-sm"
              style={{ borderColor: "var(--border)", background: "var(--card)", color: "var(--foreground)" }}
            />
          </div>
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border text-sm"
            style={{ borderColor: "var(--border)", background: "var(--card)", color: "var(--foreground)" }}
          >
            <option value="ALL">All courses</option>
            {courseBottlenecks.map((c) => (
              <option key={c.courseId} value={c.courseId}>{c.courseTitle}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={exportCsv}
            className="px-4 py-2.5 rounded-xl border text-sm font-semibold inline-flex items-center gap-1.5"
            style={{ borderColor: "var(--border)", background: "var(--card)", color: "var(--foreground)" }}
          >
            <DownloadSimple size={16} weight="bold" /> Export CSV
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {(
            [
              ["ALL", `All (${counts.ALL})`],
              ["stuck", `Needs attention (${counts.stuck})`],
              ["on_track", `On track (${counts.on_track})`],
              ["not_started", `Not started (${counts.not_started})`],
              ["waiting_drip", `Waiting on drip (${counts.waiting_drip})`],
              ["completed", `Completed (${counts.completed})`],
            ] as const
          ).map(([key, label]) => {
            const active = statusFilter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className="px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors"
                style={{
                  borderColor: active ? "var(--primary)" : "var(--border)",
                  background: active ? "var(--primary)" : "var(--card)",
                  color: active ? "#fff" : "var(--foreground-secondary)",
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Learner Cards */}
      <section className="space-y-3">
        {filtered.length === 0 && (
          <div className="card p-8 text-center text-sm" style={{ color: "var(--foreground-muted)" }}>
            No learners match these filters.
          </div>
        )}

        {filtered.map((learner) => {
          const isOpen = expanded.has(learner.patientId);
          const meta = STATUS_META[learner.overallStatus];
          const shownCourses =
            courseFilter === "ALL"
              ? learner.courses
              : learner.courses.filter((c) => c.courseId === courseFilter);

          return (
            <div key={learner.patientId} className="card overflow-hidden">
              <button
                type="button"
                onClick={() => toggleExpand(learner.patientId)}
                className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:opacity-95"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span style={{ color: "var(--foreground-muted)" }}>
                    {isOpen ? <CaretDown size={15} weight="bold" /> : <CaretRight size={15} weight="bold" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm" style={{ color: "var(--foreground)" }}>
                        {learner.name}
                      </span>
                      <span
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-1"
                        style={{ background: meta.bg, color: meta.color }}
                      >
                        {learner.overallStatus === "stuck" && <WarningCircle size={11} weight="fill" />}
                        {learner.overallStatus === "completed" && <CheckCircle size={11} weight="fill" />}
                        {learner.overallStatus === "waiting_drip" && <Lock size={11} weight="bold" />}
                        {meta.label}
                      </span>
                    </div>
                    <div className="text-xs mt-0.5 flex items-center gap-2 flex-wrap" style={{ color: "var(--foreground-muted)" }}>
                      <span>{learner.email}</span>
                      <span>· {shownCourses.length} course{shownCourses.length !== 1 ? "s" : ""}</span>
                      {learner.testHistory.length > 0 && (
                        <span>
                          · {learner.testHistory.length} test{learner.testHistory.length !== 1 ? "s" : ""} ({learner.testHistory.filter((t) => t.passed).length} passed)
                        </span>
                      )}
                      <span>· Last active: {formatRelativeDate(learner.lastActivityAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 flex-shrink-0">
                  <div className="text-right hidden sm:block">
                    <div className="text-xs font-mono font-bold" style={{ color: "var(--foreground)" }}>
                      {learner.avgPct}% avg
                    </div>
                    <div className="w-24 h-1.5 rounded-full overflow-hidden mt-1" style={{ background: "var(--card-secondary)" }}>
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${learner.avgPct}%`,
                          background: learner.overallStatus === "stuck" ? "var(--danger)" : learner.avgPct === 100 ? "var(--success)" : "var(--primary)",
                        }}
                      />
                    </div>
                  </div>
                </div>
              </button>

              {isOpen && (
                <div className="border-t divide-y divide-[var(--border)]" style={{ borderColor: "var(--border)", background: "var(--card-secondary)" }}>
                  {shownCourses.length === 0 ? (
                    <div className="px-5 py-4 text-xs" style={{ color: "var(--foreground-muted)" }}>
                      Not enrolled in any courses yet.
                    </div>
                  ) : (
                    shownCourses.map((c) => {
                      const cMeta = STATUS_META[c.statusCategory];
                      return (
                        <div key={c.enrollmentId} className="px-5 py-3.5 space-y-2">
                          <div className="flex items-start justify-between gap-3 flex-wrap">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <BookOpen size={14} weight="duotone" style={{ color: "var(--primary)" }} />
                                <span className="font-semibold text-sm" style={{ color: "var(--foreground)" }}>
                                  {c.courseTitle}
                                </span>
                                <span
                                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                                  style={{ background: cMeta.bg, color: cMeta.color }}
                                >
                                  {cMeta.label}
                                </span>
                              </div>
                              <div className="mt-1.5 text-xs space-y-1" style={{ color: "var(--foreground-secondary)" }}>
                                {c.currentLessonTitle ? (
                                  <div>
                                    <span style={{ color: "var(--foreground-muted)" }}>Currently at: </span>
                                    <strong style={{ color: "var(--foreground)" }}>
                                      {c.currentModuleTitle} → {c.currentLessonTitle}
                                    </strong>
                                  </div>
                                ) : c.statusCategory === "completed" ? (
                                  <div style={{ color: "var(--success)" }}>Finished all {c.totalLessons} lessons</div>
                                ) : null}

                                {c.stuckReason && (
                                  <div className="inline-flex items-center gap-1.5 font-medium" style={{ color: "var(--danger)" }}>
                                    <WarningCircle size={13} weight="fill" />
                                    {c.stuckReason}
                                  </div>
                                )}

                                {c.statusCategory === "waiting_drip" && c.dripUnlockDays !== null && (
                                  <div className="inline-flex items-center gap-1.5" style={{ color: "var(--foreground-secondary)" }}>
                                    <Clock size={13} />
                                    Caught up on all unlocked modules — next module unlocks in {c.dripUnlockDays} day{c.dripUnlockDays === 1 ? "" : "s"}
                                  </div>
                                )}

                                {c.alerts.map((a, i) => (
                                  <div key={i} className="inline-flex items-center gap-1.5 mr-3 font-medium" style={{ color: "var(--warning)" }}>
                                    <WarningCircle size={13} weight="fill" /> {a}
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="text-right flex-shrink-0">
                              <div className="text-xs font-mono font-semibold" style={{ color: "var(--foreground)" }}>
                                {c.completedLessons}/{c.totalLessons} ({c.pct}%)
                              </div>
                              <div className="text-[11px] mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                                {formatRelativeDate(c.lastActivityAt)}
                              </div>
                            </div>
                          </div>

                          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--border)" }}>
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${c.pct}%`,
                                background: c.statusCategory === "stuck" ? "var(--danger)" : c.pct === 100 ? "var(--success)" : "var(--primary)",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}

                  {/* Saved Quiz & Assessment Attempt History */}
                  {learner.testHistory.length > 0 && (
                    <div className="px-5 py-3.5 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: "var(--foreground)" }}>
                        <Exam size={14} weight="fill" style={{ color: "var(--primary)" }} />
                        Saved Tests &amp; Quiz Attempts ({learner.testHistory.length})
                      </div>
                      <div className="space-y-1.5">
                        {learner.testHistory
                          .filter((t) => courseFilter === "ALL" || t.courseId === courseFilter)
                          .map((t) => (
                            <div
                              key={t.id}
                              className="flex items-center justify-between gap-3 flex-wrap text-xs px-3 py-2 rounded-lg border"
                              style={{ background: "var(--card)", borderColor: "var(--border-light)" }}
                            >
                              <div className="flex items-center gap-2 flex-wrap min-w-0">
                                <span className="font-semibold" style={{ color: "var(--foreground)" }}>
                                  {t.title}
                                </span>
                                <span style={{ color: "var(--foreground-muted)" }}>
                                  ({t.courseTitle})
                                </span>
                                <span
                                  className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                                  style={{ background: "var(--card-secondary)", color: "var(--foreground-secondary)" }}
                                >
                                  Attempt #{t.attemptNumber}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 flex-shrink-0">
                                <span
                                  className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                                  style={{
                                    background: t.passed ? "var(--success-light)" : "var(--danger-light)",
                                    color: t.passed ? "var(--success)" : "var(--danger)",
                                  }}
                                >
                                  {t.pct}% · {t.passed ? "Passed" : "Below 70%"}
                                </span>
                                <span className="font-mono" style={{ color: "var(--foreground-secondary)" }}>
                                  {t.score}/{t.total}
                                </span>
                                <span style={{ color: "var(--foreground-muted)" }}>
                                  {formatRelativeDate(t.attemptedAt)}
                                </span>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
