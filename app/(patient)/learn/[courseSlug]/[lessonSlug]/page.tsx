import { createClient, createAdminClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Lock, ArrowLeft } from "@phosphor-icons/react/ssr";
import LessonPlayer from "./LessonPlayer";
import LessonDiscussion from "@/components/LessonDiscussion";
import CourseOutlineSidebar, { type SidebarModule } from "@/components/CourseOutlineSidebar";
import { getModuleDripStatus, formatUnlockDate } from "@/lib/drip";
import { buildBunnyEmbedUrl } from "@/lib/bunnyStream";

export default async function LessonPage({ params }: { params: Promise<{ courseSlug: string; lessonSlug: string }> }) {
  const { courseSlug, lessonSlug } = await params;
  const supabase = await createClient();
  const adminSupabase = await createAdminClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: patient } = await supabase.from("patients").select("id, name, access_type").eq("auth_user_id", user.id).single();

  // Lightweight lookup first - modules/lessons are gated by RLS on having an
  // enrollment, so they can't be fetched in the same query as resolving one.
  const { data: courseRef } = await supabase.from("courses")
    .select("id").eq("slug", courseSlug).eq("published", true).single();
  if (!courseRef) notFound();

  // Active or completed: finishing a course must not lock a learner out of the
  // material they worked through. An active enrollment wins when both exist, so
  // progress keeps landing on the one still in flight.
  const { data: enrollments } = await supabase.from("enrollments")
    .select("id, status, enrolled_at")
    .eq("patient_id", patient?.id).eq("course_id", courseRef.id)
    .in("status", ["active", "completed"])
    .order("enrolled_at", { ascending: true });

  let enrollment: { id: string; status: string; enrolled_at?: string | null } | null =
    (enrollments || []).find((e) => e.status === "active") ?? (enrollments || [])[0] ?? null;

  // Same as the course overview page: all_access needs its enrollment row
  // created on first visit, since nothing else ever creates one for them. It
  // has to exist before the modules/lessons query below, or RLS hides them.
  if (!enrollment && patient?.access_type === "all_access") {
    const { data: created } = await adminSupabase
      .from("enrollments").insert({ patient_id: patient!.id, course_id: courseRef.id, status: "active" })
      .select("id, status, enrolled_at").single();
    enrollment = created ?? null;
  }

  if (!enrollment) redirect("/my-learning");
  const isReviewing = enrollment.status === "completed";

  // Graceful fallback if migration 026 (bunny_video_id) hasn't been applied yet
  const courseWithBunny = await supabase.from("courses")
    .select(`id, title, slug, modules (id, title, order, drip_days, lessons!lessons_module_id_fkey (id, title, slug, order, youtube_video_id, drive_file_id, audio_file_id, bunny_video_id, notes))`)
    .eq("id", courseRef.id).single();
  const course = !courseWithBunny.error
    ? courseWithBunny.data
    : (await supabase.from("courses")
        .select(`id, title, slug, modules (id, title, order, drip_days, lessons!lessons_module_id_fkey (id, title, slug, order, youtube_video_id, drive_file_id, audio_file_id, notes))`)
        .eq("id", courseRef.id).single()).data;
  if (!course) notFound();

  const modules = ((course.modules as any[]) || []).sort((a, b) => a.order - b.order);
  const allLessons: any[] = [];
  for (const mod of modules) {
    const drip = getModuleDripStatus(mod.drip_days, enrollment.enrolled_at, isReviewing);
    const sorted = (mod.lessons || []).sort((a: any, b: any) => a.order - b.order);
    for (const lesson of sorted) allLessons.push({ ...lesson, moduleName: mod.title, drip });
  }

  const currentIndex = allLessons.findIndex(l => l.slug === lessonSlug);
  if (currentIndex === -1) notFound();

  const lesson = allLessons[currentIndex];
  if (lesson.drip.locked) {
    return (
      <div className="p-5 sm:p-8 max-w-2xl">
        <Link href={`/learn/${courseSlug}`} className="text-sm mb-6 inline-flex items-center gap-1.5" style={{ color: "var(--foreground-secondary)" }}>
          <ArrowLeft size={14} weight="bold" /> Back to {course.title}
        </Link>
        <div className="card p-8 text-center">
          <div className="w-12 h-12 rounded-2xl mx-auto mb-4 flex items-center justify-center" style={{ background: "var(--warning-light)", color: "var(--warning)" }}>
            <Lock size={24} weight="duotone" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--warning)" }}>{lesson.moduleName}</p>
          <h1 className="text-xl font-bold mb-2" style={{ color: "var(--foreground)" }}>{lesson.title}</h1>
          <p className="text-sm mb-6" style={{ color: "var(--foreground-secondary)" }}>
            This module is on a drip schedule and unlocks in <strong>{lesson.drip.daysRemaining} day{lesson.drip.daysRemaining === 1 ? "" : "s"}</strong> ({formatUnlockDate(lesson.drip.unlockDate)}).
          </p>
          <Link href={`/learn/${courseSlug}`} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-semibold primary-gradient">
            <ArrowLeft size={14} weight="bold" /> Return to course outline
          </Link>
        </div>
      </div>
    );
  }

  const prevCandidate = currentIndex > 0 ? allLessons[currentIndex - 1] : null;
  const nextCandidate = currentIndex < allLessons.length - 1 ? allLessons[currentIndex + 1] : null;
  const prevLesson = prevCandidate && !prevCandidate.drip.locked ? prevCandidate : null;
  const nextLesson = nextCandidate && !nextCandidate.drip.locked ? nextCandidate : null;

  // Fetch progress with last_position_seconds (graceful fallback if migration 025 isn't applied yet)
  const progressPromise = (async () => {
    const withPos = await supabase
      .from("lesson_progress")
      .select("lesson_id, completed, last_position_seconds")
      .eq("enrollment_id", enrollment.id);
    if (!withPos.error) return withPos;
    return supabase
      .from("lesson_progress")
      .select("lesson_id, completed")
      .eq("enrollment_id", enrollment.id);
  })();

  const [{ data: progress }, { data: quiz }, { data: assignment }, { data: comments }, { data: resources }] = await Promise.all([
    progressPromise,
    adminSupabase.from("quizzes")
      .select("id, title, quiz_questions(id, question, question_type, options, correct_answer, image_path)")
      .eq("lesson_id", lesson.id).maybeSingle(),
    adminSupabase.from("assignments").select("id, title, prompt").eq("lesson_id", lesson.id).maybeSingle(),
    adminSupabase
      .from("lesson_comments")
      .select("id, body, created_at, parent_id, patient_id, patients (name, role)")
      .eq("lesson_id", lesson.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: true }),
    supabase.from("resources").select("id, url, name").eq("lesson_id", lesson.id).order("order_index"),
  ]);

  const completedIds = new Set((progress || []).filter((p: any) => p.completed).map((p: any) => p.lesson_id));
  const isCompleted = completedIds.has(lesson.id);
  const currentProgressRow = (progress || []).find((p: any) => p.lesson_id === lesson.id) as any;
  const initialPositionSeconds = Number(currentProgressRow?.last_position_seconds || 0);

  const sidebarModules: SidebarModule[] = modules.map((mod: any) => {
    const drip = getModuleDripStatus(mod.drip_days, enrollment!.enrolled_at, isReviewing);
    const sortedLessons = (mod.lessons || []).sort((a: any, b: any) => a.order - b.order);
    return {
      id: mod.id,
      title: mod.title,
      locked: drip.locked,
      daysRemaining: drip.daysRemaining,
      unlockDateLabel: formatUnlockDate(drip.unlockDate),
      lessons: sortedLessons.map((l: any) => ({
        id: l.id,
        title: l.title,
        slug: l.slug,
        hasVideo: Boolean(l.bunny_video_id || l.drive_file_id || l.youtube_video_id),
        hasAudio: Boolean(l.audio_file_id),
        completed: completedIds.has(l.id),
      })),
    };
  });

  let existingSubmission = null;
  if (assignment) {
    const { data: sub } = await adminSupabase.from("assignment_submissions")
      .select("id, response, status, feedback, submitted_at, file_path, file_name, file_size")
      .eq("patient_id", patient?.id).eq("assignment_id", assignment.id).maybeSingle();
    existingSubmission = sub;
  }

  return (
    <div className="p-5 sm:p-6 max-w-7xl mx-auto">
      <div className="flex items-center gap-2 text-xs mb-5 flex-wrap" style={{ color: "var(--foreground-muted)" }}>
        <Link href="/my-learning" style={{ color: "var(--foreground-secondary)" }}>My Learning</Link>
        <span>/</span>
        <Link href={`/learn/${courseSlug}`} style={{ color: "var(--foreground-secondary)" }}>{course.title}</Link>
        <span>/</span>
        <span style={{ color: "var(--foreground)" }}>{lesson.title}</span>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <div className="flex-1 min-w-0 w-full">
          <p className="text-xs font-semibold mb-2 uppercase tracking-wide" style={{ color: "var(--primary)" }}>{lesson.moduleName}</p>
          <h1 className="text-2xl font-bold mb-5" style={{ color: "var(--foreground)" }}>{lesson.title}</h1>
          <LessonPlayer
            lessonId={lesson.id}
            enrollmentId={enrollment.id}
            patientId={patient?.id || ""}
            youtubeVideoId={lesson.youtube_video_id}
            driveFileId={lesson.drive_file_id}
            audioFileId={lesson.audio_file_id}
            bunnyEmbedUrl={lesson.bunny_video_id ? buildBunnyEmbedUrl(lesson.bunny_video_id) : null}
            notes={lesson.notes}
            resources={resources || []}
            isCompleted={isCompleted}
            initialPositionSeconds={initialPositionSeconds}
            prevLesson={prevLesson ? { slug: prevLesson.slug, title: prevLesson.title } : null}
            nextLesson={nextLesson ? { slug: nextLesson.slug, title: nextLesson.title } : null}
            courseSlug={courseSlug}
            totalLessons={allLessons.length}
            currentIndex={currentIndex}
            quiz={quiz ? { id: quiz.id, title: quiz.title, questions: (quiz.quiz_questions as any[]) || [] } : null}
            assignment={assignment ? { id: assignment.id, title: assignment.title, prompt: assignment.prompt } : null}
            existingSubmission={existingSubmission}
            isReviewing={isReviewing}
          />

          <div className="mt-8">
            <LessonDiscussion
              lessonId={lesson.id}
              comments={(comments as any[]) || []}
              currentPatientId={patient?.id || ""}
              canModerate={false}
            />
          </div>
        </div>

        <CourseOutlineSidebar
          courseTitle={course.title}
          courseSlug={courseSlug}
          currentLessonId={lesson.id}
          modules={sidebarModules}
          completedCount={completedIds.size}
          totalLessons={allLessons.length}
        />
      </div>
    </div>
  );
}
