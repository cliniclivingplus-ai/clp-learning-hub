"use client";
import { useState } from "react";
import { accentFor, categoryPillStyle } from "@/lib/categoryColor";

type Enrollment = {
  status: "active" | "completed";
  courses: { title: string | null; category: string | null } | null;
};

type Row = { key: string; label: string; count: number; category?: string | null };

/**
 * How many learners are actually enrolled right now, by course and by
 * category - built from the enrollments table itself, not the request
 * queue below. A course-pass grant enrols someone without ever creating a
 * request, so this is the only count that isn't quietly missing people.
 */
export default function EnrollmentCounts({ enrollments }: { enrollments: Enrollment[] }) {
  const [view, setView] = useState<"course" | "category">("course");

  const byCourse = new Map<string, number>();
  const byCategory = new Map<string, number>();
  const categoryOf = new Map<string, string | null>();
  for (const e of enrollments) {
    const title = e.courses?.title || "Untitled course";
    byCourse.set(title, (byCourse.get(title) ?? 0) + 1);
    const category = e.courses?.category;
    categoryOf.set(title, category ?? null);
    if (category) byCategory.set(category, (byCategory.get(category) ?? 0) + 1);
  }

  const toRows = (m: Map<string, number>, withCategory: boolean): Row[] =>
    Array.from(m.entries())
      .map(([label, count]) => ({ key: label, label, count, category: withCategory ? label : undefined }))
      .sort((a, b) => b.count - a.count);

  const rows = view === "course" ? toRows(byCourse, false) : toRows(byCategory, true);
  const max = Math.max(1, ...rows.map((r) => r.count));
  const totalEnrolled = enrollments.length;

  return (
    <div className="card px-5 py-4 mb-6 max-w-2xl">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <h2 className="font-bold text-[15px]" style={{ color: "var(--foreground)" }}>Enrolled learners</h2>
          <p className="text-[13px] mt-0.5" style={{ color: "var(--foreground-muted)" }}>
            {totalEnrolled} active or completed, including course passes
          </p>
        </div>
        <div className="flex gap-0.5 p-0.5 rounded-lg flex-shrink-0" style={{ background: "var(--card-secondary)" }}>
          {(["course", "category"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              aria-pressed={view === v}
              className="text-[13px] font-bold px-2.5 py-1 rounded-md"
              style={
                view === v
                  ? { background: "var(--card)", color: "var(--foreground)", boxShadow: "0 1px 2px rgba(0,0,0,0.06)" }
                  : { color: "var(--foreground-muted)" }
              }
            >
              {v === "course" ? "Course" : "Category"}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="text-[15px]" style={{ color: "var(--foreground-muted)" }}>No one is enrolled in anything yet.</p>
      ) : (
        <div className="space-y-1.5">
          {rows.map((row) => (
            <div key={row.key} className="flex items-center gap-x-3 flex-wrap sm:flex-nowrap">
              <div className="w-full sm:w-[21rem] flex-shrink-0 truncate">
                {row.category ? (
                  <span className="text-[13px] font-bold px-2 py-0.5 rounded-full" style={categoryPillStyle(row.category)}>
                    {row.label}
                  </span>
                ) : (
                  <span className="text-[13px] font-semibold" style={{ color: "var(--foreground-secondary)" }} title={row.label}>{row.label}</span>
                )}
              </div>
              <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "var(--card-secondary)" }}>
                <div className="h-full rounded-full" style={{ width: `${(row.count / max) * 100}%`, background: `var(--pop-${accentFor(row.category ?? categoryOf.get(row.label))})` }} />
              </div>
              <span className="w-6 text-right text-[13px] font-mono font-bold flex-shrink-0" style={{ color: "var(--foreground)" }}>
                {row.count}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
