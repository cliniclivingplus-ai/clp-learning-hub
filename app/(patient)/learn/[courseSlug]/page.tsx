import { createClient, createAdminClient } from "@/lib/supabase/server";
import { ArrowLeft, ArrowRight, CaretDown, Check, PlayCircle, FilePdf, Lock } from "@phosphor-icons/react/ssr";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { accentAt, accentFor, worldStyle } from "@/lib/categoryColor";
import { categoryIcon } from "@/lib/categoryIcon";
import ProgressBar from "@/components/ui/ProgressBar";
import ModuleAssessmentWrapper from "./ModuleAssessmentWrapper";
import { getModuleDripStatus, formatUnlockDate } from "@/lib/drip";

export default async function LearnCoursePage({ params }: { params: Promise<{ courseSlug: string }> }) {
  const { courseSlug } = await params;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: patient } = await supabase.from("patients").select("id, access_type").eq("auth_user_id", user.id).single();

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

  // all_access means exactly that - there is nothing to request or be granted,
  // so the enrollment row a lesson needs has to be created the first time they
  // actually show up. RLS only lets an admin insert one, hence the admin client.
  // It has to exist before the modules/lessons query below, or RLS hides them.
  if (!enrollment && patient?.access_type === "all_access") {
    const admin = await createAdminClient();
    const { data: created } = await admin
      .from("enrollments").insert({ patient_id: patient!.id, course_id: courseRef.id, status: "active" })
      .select("id, status, enrolled_at").single();
    enrollment = created ?? null;
  }

  if (!enrollment) redirect("/my-learning");
  const isReviewing = enrollment.status === "completed";

  // Independent once the enrollment exists - no reason to pay for two round
  // trips in series when neither query needs the other's result.
  const [{ data: course }, { data: progress }] = await Promise.all([
    supabase.from("courses")
      .select(`id, title, slug, category, modules (id, title, order, drip_days, resources(id, url, name, order_index), lessons!lessons_module_id_fkey (id, title, slug, order, youtube_video_id, drive_file_id, audio_file_id))`)
      .eq("id", courseRef.id).single(),
    supabase.from("lesson_progress").select("lesson_id, completed").eq("enrollment_id", enrollment.id),
  ]);
  if (!course) notFound();
  const completedIds = new Set((progress || []).filter(p => p.completed).map(p => p.lesson_id));

  const modules = ((course.modules as any[]) || []).sort((a, b) => a.order - b.order).map(m => ({
    ...m,
    drip: getModuleDripStatus(m.drip_days, enrollment?.enrolled_at, isReviewing),
    lessons: (m.lessons || []).sort((a: any, b: any) => a.order - b.order),
    resources: (m.resources || []).sort((a: any, b: any) => a.order_index - b.order_index),
  }));

  const totalLessons = modules.reduce((acc, m) => acc + m.lessons.length, 0);
  const completedCount = completedIds.size;
  const pct = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  let firstIncomplete: any = null;
  for (const mod of modules) {
    if (mod.drip.locked) continue;
    for (const lesson of mod.lessons) {
      if (!completedIds.has(lesson.id)) { firstIncomplete = lesson; break; }
    }
    if (firstIncomplete) break;
  }

  const TopicIcon = categoryIcon(course.category);
  const currentModuleId = modules.find((m) => m.lessons.some((l: any) => l.id === firstIncomplete?.id))?.id ?? modules[0]?.id;

  // Module quizzes, assessments and this learner's attempts - three
  // independent lookups, run together instead of one after another.
  const moduleIds = modules.map(m => m.id);
  const [{ data: moduleQuizzes }, { data: assessments }, { data: assessmentAttempts }] = await Promise.all([
    supabase.from("quizzes")
      .select("id, title, module_id, quiz_questions(id, question, question_type, options, correct_answer, image_path)")
      .in("module_id", moduleIds),
    supabase.from("assessments")
      .select("id, title, instructions, pass_threshold, module_id, assessment_questions(id, question, question_type, options, correct_answer, order)")
      .in("module_id", moduleIds),
    supabase.from("assessment_attempts")
      .select("assessment_id, score, passed, attempted_at")
      .eq("patient_id", patient?.id)
      .order("attempted_at", { ascending: false }),
  ]);

  return (
    <div style={worldStyle(accentFor(course.category))}>
      <section className="world-surface relative overflow-hidden">
        <span className="absolute -right-20 -top-20 w-72 h-72 rounded-full" style={{ background: "var(--pop)" }} aria-hidden="true" />
        <TopicIcon size={150} weight="fill" className="hidden md:block absolute right-14 top-8" aria-hidden="true" />
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-10 md:pb-12">
          <Link href="/my-learning" className="text-[15px] mb-8 inline-flex items-center gap-1.5 hover:underline" style={{ color: "var(--on-ink-muted)" }}>
            <ArrowLeft size={14} weight="bold" /> My learning
          </Link>
          <h1 className="text-4xl md:text-6xl leading-[1.02] max-w-[18ch]">{course.title}</h1>
          <div className="mt-8 flex items-end justify-between gap-6 flex-wrap">
            <div className="flex-1 min-w-[240px] max-w-md">
              <ProgressBar pct={pct} label="Course progress" onInk />
              <p className="text-[15px] mt-2.5" style={{ color: "var(--on-ink-muted)" }}>
                {completedCount} of {totalLessons} lessons done{isReviewing || pct === 100 ? ". Course complete, and every lesson stays open." : ""}
              </p>
            </div>
            {firstIncomplete && (
              <Link href={`/learn/${courseSlug}/${firstIncomplete.slug}`}
                className="btn-highlight inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl text-lg">
                {isReviewing ? "Review course" : completedCount === 0 ? "Start course" : "Continue"} <ArrowRight size={15} weight="bold" />
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 md:py-14">
      <h2 className="text-3xl mb-5">Your path</h2>
      <div className="space-y-4">
        {modules.map((mod, mi) => {
          const modQuiz = moduleQuizzes?.find(q => q.module_id === mod.id);
          const modAssessment = assessments?.find(a => a.module_id === mod.id);
          const lastAttempt = assessmentAttempts?.find(a => a.assessment_id === modAssessment?.id) || null;
          const allModLessonsComplete = mod.lessons.length > 0 && mod.lessons.every((l: any) => completedIds.has(l.id));

          const isLocked = mod.drip.locked;
          const modDone = mod.lessons.filter((l: any) => completedIds.has(l.id)).length;
          const modPct = mod.lessons.length > 0 ? Math.round((modDone / mod.lessons.length) * 100) : 0;

          return (
            <details key={mod.id} open={mod.id === currentModuleId} className="card overflow-hidden" style={worldStyle(accentAt(mi))}>
              <summary className="px-5 py-4 flex items-center gap-4">
                <span
                  className="display w-14 h-14 rounded-2xl flex items-center justify-center text-2xl flex-shrink-0 text-white"
                  style={{ background: isLocked ? "var(--foreground-muted)" : "var(--deep)" }}
                >
                  {isLocked ? <Lock size={24} weight="fill" /> : allModLessonsComplete ? <Check size={28} weight="bold" /> : mi + 1}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-extrabold text-lg leading-snug">{mod.title}</span>
                  {isLocked ? (
                    <span className="block text-[15px] font-bold mt-0.5" style={{ color: "var(--warning)" }}>
                      Opens in {mod.drip.daysRemaining} day{mod.drip.daysRemaining === 1 ? "" : "s"} ({formatUnlockDate(mod.drip.unlockDate)})
                    </span>
                  ) : (
                    <span className="flex items-center gap-3 mt-1.5">
                      <ProgressBar pct={modPct} label={`Progress in ${mod.title}`} className="w-full max-w-56" />
                      <span className="text-[15px] font-bold whitespace-nowrap" style={{ color: "var(--foreground-muted)" }}>
                        {modDone} of {mod.lessons.length}
                      </span>
                    </span>
                  )}
                </span>
                <CaretDown size={20} weight="bold" className="caret flex-shrink-0" />
              </summary>
              {!isLocked && mod.resources.map((r: any) => (
                <a key={r.id} href={r.url} target="_blank" rel="noopener"
                  className="flex items-center gap-3 px-5 py-3 border-t-2"
                  style={{ borderColor: "var(--border-light)", color: "var(--primary)" }}>
                  <FilePdf size={16} weight="fill" className="flex-shrink-0" />
                  <span className="text-[15px] font-bold">{r.name}</span>
                </a>
              ))}
              {mod.lessons.map((lesson: any, li: number) => {
                const done = completedIds.has(lesson.id);
                if (isLocked) {
                  return (
                    <div key={lesson.id}
                      className="flex items-center gap-3 px-5 py-3 border-t-2 cursor-not-allowed"
                      style={{ borderColor: "var(--border-light)" }}>
                      <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-[15px] font-extrabold"
                        style={{ background: "var(--card-secondary)", color: "var(--foreground-muted)" }}>
                        <Lock size={11} weight="bold" />
                      </div>
                      <span className="text-[15px] flex-1" style={{ color: "var(--foreground-muted)" }}>{lesson.title}</span>
                    </div>
                  );
                }
                return (
                  <Link key={lesson.id} href={`/learn/${courseSlug}/${lesson.slug}`}
                    className="flex items-center gap-3 px-5 py-3.5 border-t-2 hover:bg-card-secondary"
                    style={{ borderColor: "var(--border-light)", }}>
                    <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-[15px] font-extrabold"
                      style={{ background: done ? "var(--deep)" : "var(--tint)", color: done ? "white" : "var(--world-text)" }}>
                      {done ? <Check size={18} weight="bold" /> : li + 1}
                    </div>
                    <span className="text-base font-bold flex-1" style={{ color: done ? "var(--foreground-muted)" : "var(--foreground)" }}>{lesson.title}</span>
                    {(lesson.drive_file_id || lesson.youtube_video_id) && <PlayCircle size={24} weight="fill" style={{ color: "var(--world-text)" }} />}
                  </Link>
                );
              })}

              {/* Module quiz */}
              {!isLocked && modQuiz && allModLessonsComplete && (
                <div className="px-5 py-4 border-t" style={{ borderColor: "var(--border)" }}>
                  <ModuleAssessmentWrapper
                    type="quiz"
                    quizId={modQuiz.id}
                    quizTitle={modQuiz.title}
                    questions={(modQuiz.quiz_questions as any[]) || []}
                    patientId={patient?.id || ""}
                  />
                </div>
              )}

              {/* Module assessment */}
              {!isLocked && modAssessment && allModLessonsComplete && (
                <div className="px-5 py-4 border-t" style={{ borderColor: "var(--border)" }}>
                  <ModuleAssessmentWrapper
                    type="assessment"
                    assessmentId={modAssessment.id}
                    assessmentTitle={modAssessment.title}
                    instructions={modAssessment.instructions}
                    passThreshold={modAssessment.pass_threshold}
                    questions={(modAssessment.assessment_questions as any[]) || []}
                    enrollmentId={enrollment.id}
                    lastAttempt={lastAttempt}
                  />
                </div>
              )}
            </details>
          );
        })}
      </div>
      </div>
    </div>
  );
}
