"use client";
import { useState } from "react";
import { MagnifyingGlass, X } from "@phosphor-icons/react";
import StaffCourseRow from "@/components/StaffCourseRow";
import EditCategory from "./EditCategory";

type Course = {
  id: string;
  slug: string;
  title: string;
  category: string | null;
  thumbnail_url: string | null;
  published: boolean;
  instructor_id: string | null;
  creator?: { name: string | null; email: string | null } | null;
  modules?: { id: string }[] | null;
};

type Instructor = { id: string; name: string | null; email: string | null };

type Status = "all" | "published" | "draft";

export default function CourseList({
  courses,
  instructors,
}: {
  courses: Course[];
  instructors: Instructor[];
}) {
  const [status, setStatus] = useState<Status>("all");
  const [category, setCategory] = useState<string>("all");
  const [search, setSearch] = useState("");

  const published = courses.filter((c) => c.published).length;

  const FILTERS: { value: Status; label: string; count: number }[] = [
    { value: "all", label: "All", count: courses.length },
    { value: "published", label: "Published", count: published },
    { value: "draft", label: "Drafts", count: courses.length - published },
  ];

  // Whatever categories actually exist right now, so the filter and the
  // datalist offered when editing a category never drift from reality.
  const categories = Array.from(new Set(courses.map((c) => c.category).filter((c): c is string => !!c))).sort();

  // Status and category narrow first so the search term's matches (and the
  // pill counts) describe what's actually on screen, not the whole catalog.
  const term = search.trim().toLowerCase();
  const byStatus =
    status === "all" ? courses : courses.filter((c) => (status === "published" ? c.published : !c.published));
  const byCategory = category === "all" ? byStatus : byStatus.filter((c) => c.category === category);
  const visible = term
    ? byCategory.filter((c) =>
        [c.title, c.slug, c.category, c.creator?.name, c.creator?.email]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(term)
      )
    : byCategory;

  return (
    <>
      <div className="flex items-center gap-3 flex-wrap mb-4">
        <div className="relative flex-1 min-w-56">
          <MagnifyingGlass
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: "var(--foreground-muted)" }}
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search courses or authors"
            aria-label="Search courses"
            className="w-full pl-9 pr-9 py-2 rounded-lg text-[15px] border"
            style={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--foreground)" }}
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5"
              style={{ color: "var(--foreground-muted)" }}
            >
              <X size={14} weight="bold" />
            </button>
          )}
        </div>
        {categories.length > 0 && (
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="py-2 px-3 rounded-lg text-[15px] border"
            style={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--foreground)" }}
          >
            <option value="all">All categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
        <div className="flex gap-0.5 p-0.5 rounded-lg border" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          {FILTERS.map((f) => {
            const active = status === f.value;
            return (
              <button
                key={f.value}
                onClick={() => setStatus(f.value)}
                aria-pressed={active}
                className="text-[13px] font-bold px-3 py-1.5 rounded-md"
                style={active
                  ? { background: "var(--primary-light)", color: "var(--primary)" }
                  : { color: "var(--foreground-secondary)" }}
              >
                {f.label} {f.count}
              </button>
            );
          })}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="text-[15px] py-8 text-center" style={{ color: "var(--foreground-muted)" }}>
          {term
            ? `No courses match "${search.trim()}"${status === "all" ? "" : status === "published" ? " among published" : " among drafts"}.`
            : category !== "all"
            ? `No matching courses in ${category}.`
            : status === "published"
              ? "Nothing is published yet."
              : "No drafts - everything is published."}
        </p>
      ) : (
        <ul className="card overflow-hidden">
          {visible.map((course) => {
            const modules = course.modules ?? [];
            // The course belongs to whoever made it - created_by when it's set,
            // otherwise the assigned instructor (how every course made before
            // that column was tracked is credited).
            const assigned = instructors.find((i) => i.id === course.instructor_id);
            const author = course.creator?.name || course.creator?.email || assigned?.name || assigned?.email;
            return (
              <StaffCourseRow
                key={course.id}
                basePath={`/admin/courses/${course.id}`}
                title={course.title}
                category={course.category}
                thumbnailUrl={course.thumbnail_url}
                published={course.published}
                meta={`${modules.length} module${modules.length !== 1 ? "s" : ""}${author ? `, by ${author}` : ""}`}
                categorySlot={<EditCategory courseId={course.id} category={course.category} existingCategories={categories} />}
              />
            );
          })}
        </ul>
      )}
    </>
  );
}
