import { createClient } from "@/lib/supabase/server";
import { ArrowLeft, CaretDown, Certificate, Clock, PlayCircle, Stack } from "@phosphor-icons/react/ssr";
import { notFound } from "next/navigation";
import Link from "next/link";
import EnrollButton from "./EnrollButton";
import { accentAt, accentFor, worldStyle } from "@/lib/categoryColor";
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
    <div style={worldStyle(accentFor(course.category))}>
      <section className="world-surface relative overflow-hidden">
        <span className="absolute right-0 top-0 w-44 h-44 rounded-bl-full" style={{ background: "var(--pop)" }} aria-hidden="true" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-12 lg:pb-16 lg:pr-[27rem]">
          <Link href="/courses" className="text-[15px] inline-flex items-center gap-1.5 mb-8 hover:underline" style={{ color: "var(--on-ink-muted)" }}>
            <ArrowLeft size={14} weight="bold" /> All courses
          </Link>
          {course.category && (
            <p className="flex w-fit items-center gap-2 rounded-full pl-2.5 pr-4 py-1.5 mb-4 font-extrabold" style={{ background: "var(--highlight)", color: "var(--on-highlight)" }}>
              <TopicIcon size={20} weight="fill" /> {course.category}
            </p>
          )}
          <h1 className="text-4xl md:text-6xl leading-[1.02]">{course.title}</h1>
          <p className="text-lg leading-relaxed mt-5 max-w-[62ch]" style={{ color: "var(--on-ink-muted)" }}>
            {course.description}
          </p>
          {hasReviews && (
            <p className="flex items-center gap-2 mt-6 text-[15px]">
              <Stars value={rating} size={15} />
              <span className="font-bold">{rating.toFixed(1)}</span>
              <span style={{ color: "var(--on-ink-muted)" }}>
                from {course.review_count} review{course.review_count !== 1 ? "s" : ""}
              </span>
            </p>
          )}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:grid lg:grid-cols-[1fr_23rem] lg:gap-12">
        {/* First in the source so a phone shows the enrol button before the
            curriculum; on desktop it sits beside it and overlaps the banner. */}
        <aside className="lg:col-start-2 lg:row-start-1 -mt-6 lg:-mt-56">
          <div className="card overflow-hidden lg:sticky lg:top-24" style={{ boxShadow: "var(--shadow-lg)" }}>
            <CourseCover title={course.title} category={course.category} thumbnailUrl={course.thumbnail_url} />
            <div className="p-6">
              <EnrollButton courseId={course.id} courseSlug={course.slug} isLoggedIn={!!user} alreadyEnrolled={alreadyEnrolled} />
              <ul className="mt-6 space-y-3 text-base font-bold">
                <li className="flex items-center gap-3"><Stack size={24} weight="fill" style={{ color: "var(--world-text)" }} /> {modules.length} module{modules.length !== 1 ? "s" : ""}</li>
                <li className="flex items-center gap-3"><PlayCircle size={24} weight="fill" style={{ color: "var(--world-text)" }} /> {totalLessons} lesson{totalLessons !== 1 ? "s" : ""}</li>
                <li className="flex items-center gap-3"><Clock size={24} weight="fill" style={{ color: "var(--world-text)" }} /> Learn at your own pace</li>
                <li className="flex items-center gap-3"><Certificate size={24} weight="fill" style={{ color: "var(--world-text)" }} /> Certificate when you finish</li>
              </ul>
            </div>
          </div>
        </aside>

        <div className="lg:col-start-1 lg:row-start-1 py-12 min-w-0">
          {modules.length > 0 && (
            <section>
              <h2 className="text-3xl md:text-4xl mb-6">What you will learn</h2>
              <div className="space-y-3">
                {modules.map((mod, i) => {
                  const lessons = (mod.lessons || []).sort((a: any, b: any) => a.order - b.order);
                  return (
                    <details key={mod.id} open={i === 0} className="card overflow-hidden" style={worldStyle(accentAt(i))}>
                      <summary className="flex items-center gap-4 px-5 py-4">
                        <span className="display text-xl w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 text-white" style={{ background: "var(--deep)" }}>{i + 1}</span>
                        <span className="flex-1 min-w-0">
                          <span className="block font-extrabold text-lg leading-snug">{mod.title}</span>
                          <span className="block text-[15px] mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                            {lessons.length} lesson{lessons.length !== 1 ? "s" : ""}
                          </span>
                        </span>
                        <CaretDown size={16} weight="bold" className="caret flex-shrink-0" />
                      </summary>
                      <ul className="pb-4">
                        {lessons.map((lesson: any) => (
                          <li key={lesson.id} className="flex items-start gap-3 pl-[5.25rem] pr-5 py-2 text-base" style={{ color: "var(--foreground-secondary)" }}>
                            <PlayCircle size={21} weight="fill" className="flex-shrink-0 mt-0.5" style={{ color: "var(--world-text)" }} />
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

          <div className="mt-14">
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
