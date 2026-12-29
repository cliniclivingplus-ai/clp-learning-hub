import { createClient } from "@/lib/supabase/server";
import { ArrowLeft, CaretDown, Certificate, Clock, PlayCircle, Stack } from "@phosphor-icons/react/ssr";
import { notFound } from "next/navigation";
import Link from "next/link";
import EnrollButton from "./EnrollButton";
import { accentFor, worldStyle } from "@/lib/categoryColor";
import { categoryIcon } from "@/lib/categoryIcon";
import CourseCover from "@/components/CourseCover";
import CourseReviews from "@/components/CourseReviews";
import { Stars } from "@/components/StarRating";

export default async function CourseDetailPage({ params }: { params: Promise<{ courseSlug: string }> }) {
  const { courseSlug } = await params;
  const supabase = await createClient();
  const { data: course } = await supabase
    .from("courses")
    .select("id, slug, title, description, category, thumbnail_url, avg_rating, review_count")
    .eq("slug", courseSlug)
    .eq("published", true)
    .maybeSingle();
  if (!course) notFound();

  // Curriculum comes from public_curriculum, which exposes titles and ordering
  // only. Reading the lessons table here would hand the YouTube id to anyone
  // who opens the page, enrolled or not.
  const { data: curriculum } = await supabase
    .from("public_curriculum")
    .select("module_id, module_title, module_order, lesson_id, lesson_title, lesson_order")
    .eq("course_id", course.id)
    .order("module_order")
    .order("lesson_order");

  const moduleMap = new Map<string, any>();
  for (const row of (curriculum as any[]) || []) {
    if (!moduleMap.has(row.module_id)) {
      moduleMap.set(row.module_id, {
        id: row.module_id, title: row.module_title, order: row.module_order, lessons: [],
      });
    }
    if (row.lesson_id) {
      moduleMap.get(row.module_id).lessons.push({
        id: row.lesson_id, title: row.lesson_title, order: row.lesson_order,
      });
    }
  }
  const curriculumModules = Array.from(moduleMap.values());
  const { data: { user } } = await supabase.auth.getUser();

  // Reviews are public; the write gate lives in /api/reviews.
  const { data: reviews } = await supabase
    .from("course_reviews")
    .select("id, rating, body, created_at, patient_id, patients (name)")
    .eq("course_id", course.id)
    .order("created_at", { ascending: false })
    .limit(50);

  let canReview = false;
  let myReview: { rating: number; body: string | null } | null = null;
  // Whether this viewer already has their way into the course - all_access
  // needs no request at all, and anyone with an active enrollment (granted
  // as a pass, or previously approved) is done requesting this one. Without
  // this the button offered "Request Enrollment" even to someone who
  // already had it.
  let alreadyEnrolled = false;
  if (user) {
    const { data: viewer } = await supabase
      .from("patients").select("id, access_type").eq("auth_user_id", user.id).maybeSingle();
    if (viewer) {
      const { data: enrollment } = await supabase
        .from("enrollments").select("id, status")
        .eq("course_id", course.id).eq("patient_id", viewer.id)
        .in("status", ["active", "completed"]).maybeSingle();
      canReview = Boolean(enrollment);
      alreadyEnrolled = viewer.access_type === "all_access" || enrollment?.status === "active";
      const mine = ((reviews as any[]) || []).find((r) => r.patient_id === viewer.id);
      if (mine) myReview = { rating: mine.rating, body: mine.body };
    }
  }

  const modules = curriculumModules.sort((a, b) => a.order - b.order);
  const totalLessons = modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0);
  const rating = Number(course.avg_rating) || 0;
  const TopicIcon = categoryIcon(course.category);
  const hasReviews = (course.review_count ?? 0) > 0;

  return (
    <div className="page-width pt-7 pb-14" style={worldStyle(accentFor(course.category))}>
      <Link href="/courses" className="text-sm font-medium mb-4 inline-flex items-center gap-1.5 hover:underline" style={{ color: "var(--foreground-secondary)" }}>
        <ArrowLeft size={14} weight="bold" /> All courses
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_21rem] gap-6 items-start">
        <section className="world-surface rounded-[20px] overflow-hidden px-6 py-9 sm:px-10 sm:py-12 min-h-72 flex flex-col justify-end">
          {course.category && (
            <p className="flex items-center gap-1.5 text-sm font-medium mb-2" style={{ color: "var(--on-ink-muted)" }}>
              <TopicIcon size={17} weight="fill" /> {course.category}
            </p>
          )}
          <h1 className="text-3xl md:text-[2.75rem] leading-[1.08] max-w-[20ch]">{course.title}</h1>
          <p className="text-base leading-relaxed mt-4 max-w-[58ch]" style={{ color: "var(--on-ink-muted)" }}>
            {course.description}
          </p>
          {hasReviews && (
            <p className="flex items-center gap-2 mt-4 text-sm">
              <Stars value={rating} size={15} />
              <span className="font-semibold">{rating.toFixed(1)}</span>
              <span style={{ color: "var(--on-ink-muted)" }}>
                from {course.review_count} review{course.review_count !== 1 ? "s" : ""}
              </span>
            </p>
          )}
        </section>

        {/* Second in the source so a phone shows the enrol button before the
            curriculum; on desktop it stays in view beside it. */}
        <aside className="lg:row-span-2 lg:sticky lg:top-24">
          <div className="card p-2.5 sm:grid sm:grid-cols-2 sm:items-center lg:block">
            <CourseCover title={course.title} category={course.category} thumbnailUrl={course.thumbnail_url} className="rounded-[18px]" />
            <div className="p-4 pt-5">
              <EnrollButton courseId={course.id} courseSlug={course.slug} isLoggedIn={!!user} alreadyEnrolled={alreadyEnrolled} />
              <ul className="mt-5 space-y-2.5 text-sm">
                <li className="flex items-center gap-2.5"><Stack size={18} style={{ color: "var(--world-text)" }} /> {modules.length} module{modules.length !== 1 ? "s" : ""}</li>
                <li className="flex items-center gap-2.5"><PlayCircle size={18} style={{ color: "var(--world-text)" }} /> {totalLessons} lesson{totalLessons !== 1 ? "s" : ""}</li>
                <li className="flex items-center gap-2.5"><Clock size={18} style={{ color: "var(--world-text)" }} /> Learn at your own pace</li>
                <li className="flex items-center gap-2.5"><Certificate size={18} style={{ color: "var(--world-text)" }} /> Certificate when you finish</li>
              </ul>
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          {modules.length > 0 && (
            <section>
              <h2 className="text-2xl mb-4">What you will learn</h2>
              <div className="space-y-3">
                {modules.map((mod, i) => {
                  const lessons = (mod.lessons || []).sort((a: any, b: any) => a.order - b.order);
                  return (
                    <details key={mod.id} open={i === 0} className="card overflow-hidden">
                      <summary className="flex items-center gap-3.5 px-4 sm:px-5 py-3.5">
                        <span className="text-[15px] font-semibold w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "var(--tint)", color: "var(--world-text)" }}>{i + 1}</span>
                        <span className="flex-1 min-w-0">
                          <span className="block font-semibold text-base leading-snug">{mod.title}</span>
                          <span className="block text-[13px] mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                            {lessons.length} lesson{lessons.length !== 1 ? "s" : ""}
                          </span>
                        </span>
                        <CaretDown size={16} weight="bold" className="caret flex-shrink-0" />
                      </summary>
                      <ul>
                        {lessons.map((lesson: any) => (
                          <li key={lesson.id} className="flex items-center gap-3.5 px-4 sm:px-5 py-2.5 border-t text-[15px] leading-snug" style={{ borderColor: "var(--border-light)", color: "var(--foreground-secondary)" }}>
                            <span className="w-9 flex justify-center flex-shrink-0"><PlayCircle size={20} style={{ color: "var(--world-text)" }} /></span>
                            <span>{lesson.title}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  );
                })}
              </div>
            </section>
          )}

          <div className="mt-10">
            <CourseReviews
              courseId={course.id}
              reviews={(reviews as any[]) || []}
              avgRating={rating}
              reviewCount={course.review_count ?? 0}
              canReview={canReview}
              myReview={myReview}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
