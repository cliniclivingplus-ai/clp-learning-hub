import { createClient } from "@/lib/supabase/server";
import { Suspense } from "react";
import { MagnifyingGlass, BookOpen } from "@phosphor-icons/react/ssr";
import CourseFilters from "./CourseFilters";
import CourseCard from "@/components/CourseCard";
import { getCurriculumCounts } from "@/lib/curriculumCounts";
import EmptyState from "@/components/ui/EmptyState";
import { ButtonLink } from "@/components/ui/Button";

export const metadata = { title: "Courses" };

const PAGE_SIZE = 12;

/** PostgREST `.or()` treats , ( ) as syntax - strip them out of user input. */
function sanitizeQuery(value: string) {
  return value.replace(/[,()*]/g, " ").trim().slice(0, 80);
}

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; sort?: string; page?: string }>;
}) {
  const { q = "", category = "", sort = "newest", page = "1" } = await searchParams;
  const supabase = await createClient();

  const currentPage = Math.max(1, Number(page) || 1);
  const search = sanitizeQuery(q);

  // Category pills come from the whole published catalog, not the filtered slice,
  // so the options don't vanish as you narrow down.
  const { data: allCategories } = await supabase
    .from("courses").select("category").eq("published", true).not("category", "is", null);
  const categories = Array.from(
    new Set((allCategories || []).map((row: any) => row.category).filter(Boolean))
  ).sort();

  let query = supabase
    .from("courses")
    .select(
      "id, slug, title, description, category, thumbnail_url, avg_rating, review_count",
      { count: "exact" }
    )
    .eq("published", true);

  if (search) query = query.or(`title.ilike.%${search}%,description.ilike.%${search}%`);
  if (category) query = query.eq("category", category);

  if (sort === "title") query = query.order("title", { ascending: true });
  else if (sort === "rating") query = query.order("avg_rating", { ascending: false }).order("review_count", { ascending: false });
  else if (sort === "oldest") query = query.order("created_at", { ascending: true });
  else query = query.order("created_at", { ascending: false });

  const from = (currentPage - 1) * PAGE_SIZE;
  const { data: courses, count } = await query.range(from, from + PAGE_SIZE - 1);

  const counts = await getCurriculumCounts(supabase, (courses || []).map((c: any) => c.id));

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = Boolean(search || category);

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    if (sort && sort !== "newest") params.set("sort", sort);
    if (target > 1) params.set("page", String(target));
    const qs = params.toString();
    return qs ? `/courses?${qs}` : "/courses";
  };

  return (
    <div>
      <section className="ink-surface relative overflow-hidden">
        <span className="hidden md:block absolute right-0 bottom-0 w-40 h-40 rounded-tl-full" style={{ background: "var(--pop-rose)" }} aria-hidden="true" />
        <span className="hidden md:block absolute right-40 bottom-0 w-20 h-20 rounded-tr-full" style={{ background: "var(--highlight)" }} aria-hidden="true" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 relative">
          <h1 className="text-4xl md:text-6xl">Find your next course</h1>
          <p className="text-lg mt-3" style={{ color: "var(--on-ink-muted)" }}>
            Pick one and ask to join. Your care team approves each request.
          </p>
        </div>
      </section>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-10">
      <Suspense fallback={<div className="mb-8 h-24" />}>
        <CourseFilters categories={categories as string[]} />
      </Suspense>

      {total > 0 && (
        <p className="text-base font-bold mb-5" style={{ color: "var(--foreground-muted)" }}>
          <span className="font-semibold" style={{ color: "var(--foreground-secondary)" }}>{total}</span>
          {" "}course{total !== 1 ? "s" : ""}{hasFilters ? " matching" : " available"}
        </p>
      )}

      {courses && courses.length > 0 ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((course: any) => {
              const tally = counts.get(course.id);
              return (
                <CourseCard key={course.id} course={course} modules={tally?.modules ?? 0} lessons={tally?.lessons ?? 0} />
              );
            })}
          </div>

          {totalPages > 1 && (
            <nav className="flex items-center justify-center gap-2 mt-12" aria-label="Pagination">
              {currentPage > 1 && (
                <ButtonLink href={pageHref(currentPage - 1)} variant="secondary" size="sm">
                  Previous
                </ButtonLink>
              )}
              <span className="text-[13px] px-3" style={{ color: "var(--foreground-muted)" }}>
                {currentPage} / {totalPages}
              </span>
              {currentPage < totalPages && (
                <ButtonLink href={pageHref(currentPage + 1)} variant="secondary" size="sm">
                  Next
                </ButtonLink>
              )}
            </nav>
          )}
        </>
      ) : hasFilters ? (
        <EmptyState
          icon={<MagnifyingGlass size={22} weight="fill" />}
          title="Nothing matched that search"
          description="Try a broader term, or clear the filters to see the full catalog."
          action={<ButtonLink href="/courses" variant="secondary" size="sm">Show all courses</ButtonLink>}
          tone="var(--accent-blue)"
        />
      ) : (
        <EmptyState
          icon={<BookOpen size={22} weight="fill" />}
          title="Courses are on the way"
          description="Your care team is preparing the first courses. They'll appear here as soon as they're published."
        />
      )}
      </div>
    </div>
  );
}
