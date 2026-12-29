import { createClient, createAdminClient } from "@/lib/supabase/server";
import { ArrowLeft, ArrowRight, CaretDown, Certificate, Check, FilePdf, FileText, Lock, PlayCircle, SpeakerHigh, Stack } from "@phosphor-icons/react/ssr";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { accentFor, worldStyle } from "@/lib/categoryColor";
import { categoryIcon } from "@/lib/categoryIcon";
import ProgressRing from "@/components/ui/ProgressRing";
import Odometer from "@/components/motion/Odometer";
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
      .select(`id, title, slug, category, modules (id, title, order, drip_days, resources(id, url, name, order_index), lessons!lessons_module_id_fkey (id, title, slug, order, youtube_video_id, drive_file_id, audio_file_id, bunny_video_id))`)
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

  const moduleQuizIds = (moduleQuizzes || []).map((q) => q.id);
  let moduleQuizAttempts: any[] = [];
  if (moduleQuizIds.length > 0 && patient?.id) {
    const fullModAttempts = await supabase
      .from("quiz_attempts")
      .select("id, quiz_id, score, total_questions, percentage, passed, answers, attempted_at")
      .eq("patient_id", patient.id)
      .in("quiz_id", moduleQuizIds)
      .order("attempted_at", { ascending: false });
    if (!fullModAttempts.error) {
      moduleQuizAttempts = fullModAttempts.data || [];
    } else {
      const basicModAttempts = await supabase
        .from("quiz_attempts")
        .select("id, quiz_id, score, answers, attempted_at")
        .eq("patient_id", patient.id)
        .in("quiz_id", moduleQuizIds)
        .order("attempted_at", { ascending: false });
      moduleQuizAttempts = basicModAttempts.data || [];
    }
  }

  const started = completedCount > 0;
  const facts = [
    { icon: Stack, text: `${modules.length} module${modules.length !== 1 ? "s" : ""}` },
    { icon: PlayCircle, text: `${totalLessons} lesson${totalLessons !== 1 ? "s" : ""}` },
    { icon: Certificate, text: "Certificate when you finish" },
  ];

  return (
    <div className="page-width pt-7 pb-14" style={worldStyle(accentFor(course.category))}>
      <Link href="/my-learning" className="text-sm font-medium mb-4 inline-flex items-center gap-1.5 hover:underline" style={{ color: "var(--foreground-secondary)" }}>
        <ArrowLeft size={14} weight="bold" /> My learning
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_20rem] gap-6 items-start">
        <section className="world-surface rounded-[20px] overflow-hidden px-6 py-9 sm:px-10 min-h-64 flex items-end justify-between gap-8">
          <div className="min-w-0">
            {course.category && <p className="text-sm font-medium mb-2" style={{ color: "var(--on-ink-muted)" }}>{course.category}</p>}
            <h1 className="text-3xl md:text-[2.6rem] leading-[1.08] max-w-[20ch]">{course.title}</h1>
            <ul className="flex flex-wrap gap-x-5 gap-y-1.5 mt-4 text-sm" style={{ color: "var(--on-ink-muted)" }}>
              {facts.map((f) => (
                <li key={f.text} className="inline-flex items-center gap-1.5"><f.icon size={16} /> {f.text}</li>
              ))}
            </ul>
          </div>
          <span className="glass hidden sm:flex w-24 h-24 rounded-full self-start items-center justify-center flex-shrink-0" aria-hidden="true">
            <TopicIcon size={42} weight="fill" />
          </span>
        </section>

        {/* Second in the source, so a phone shows it right under the title.
            On a computer it stays in view beside the lesson list. */}
        <aside className="card p-5 lg:row-span-2 lg:sticky lg:top-24" aria-label="Your progress">
          <div className="flex items-center gap-5">
            <ProgressRing pct={pct} label="Course progress" size={92} stroke={9}>
              <span className="display text-lg leading-none"><Odometer value={`${pct}%`} /></span>
            </ProgressRing>
            <div>
              <h2 className="text-lg">Your progress</h2>
              <p className="text-sm mt-1" style={{ color: "var(--foreground-secondary)" }}>
                {completedCount} of {totalLessons} lessons done{isReviewing || pct === 100 ? ". Every lesson stays open." : ""}
              </p>
            </div>
          </div>
          {firstIncomplete && (
            <div className="mt-5 pt-5 border-t" style={{ borderColor: "var(--border-light)" }}>
              <p className="text-[13px]" style={{ color: "var(--foreground-muted)" }}>{started ? "Up next" : "First lesson"}</p>
              <p className="text-[15px] font-semibold leading-snug mt-0.5 mb-4">{firstIncomplete.title}</p>
              <Link href={`/learn/${courseSlug}/${firstIncomplete.slug}`}
                className="primary-gradient w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-[15px]">
                {isReviewing ? "Review course" : started ? "Continue" : "Start course"} <ArrowRight size={15} weight="bold" />
              </Link>
            </div>
          )}
        </aside>

        <div className="space-y-3 min-w-0">
        <h2 className="text-2xl pt-2 pb-1">Course content</h2>
        {modules.map((mod, mi) => {
          const modQuiz = moduleQuizzes?.find(q => q.module_id === mod.id);
          const modAssessment = assessments?.find(a => a.module_id === mod.id);
          const lastAttempt = assessmentAttempts?.find(a => a.assessment_id === modAssessment?.id) || null;
          const allModLessonsComplete = mod.lessons.length > 0 && mod.lessons.every((l: any) => completedIds.has(l.id));

          const isLocked = mod.drip.locked;
          const modDone = mod.lessons.filter((l: any) => completedIds.has(l.id)).length;

          return (
            <details key={mod.id} open={mod.id === currentModuleId} className="card overflow-hidden">
              <summary className="px-4 sm:px-5 py-3.5 flex items-center gap-3.5">
                <span
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[15px] font-semibold flex-shrink-0"
                  style={isLocked
                    ? { background: "var(--card-secondary)", color: "var(--foreground-muted)" }
                    : allModLessonsComplete
                      ? { background: "var(--deep)", color: "white" }
                      : { background: "var(--tint)", color: "var(--world-text)" }}
                >
                  {isLocked ? <Lock size={16} weight="fill" /> : allModLessonsComplete ? <Check size={17} weight="bold" /> : mi + 1}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold text-base leading-snug">{mod.title}</span>
                  <span className="block text-[13px] mt-0.5" style={{ color: isLocked ? "var(--warning)" : "var(--foreground-muted)" }}>
                    {isLocked
                      ? `Opens in ${mod.drip.daysRemaining} day${mod.drip.daysRemaining === 1 ? "" : "s"} (${formatUnlockDate(mod.drip.unlockDate)})`
                      : `${modDone} of ${mod.lessons.length} done`}
                  </span>
                </span>
                <CaretDown size={16} weight="bold" className="caret flex-shrink-0" style={{ color: "var(--foreground-muted)" }} />
              </summary>
              {!isLocked && mod.resources.map((r: any) => (
                <a key={r.id} href={r.url} target="_blank" rel="noopener"
                  className="flex items-center gap-3.5 px-4 sm:px-5 py-2.5 border-t text-[15px] font-medium hover:bg-card-secondary"
                  style={{ borderColor: "var(--border-light)", color: "var(--primary)" }}>
                  <span className="w-9 flex justify-center flex-shrink-0"><FilePdf size={18} /></span>
                  {r.name}
                </a>
              ))}
              {mod.lessons.map((lesson: any) => {
                const done = completedIds.has(lesson.id);
                const isNext = lesson.id === firstIncomplete?.id;
                const LessonIcon = isLocked ? Lock
                  : lesson.bunny_video_id || lesson.drive_file_id || lesson.youtube_video_id ? PlayCircle
                  : lesson.audio_file_id ? SpeakerHigh : FileText;
                const row = (
                  <>
                    <span className="w-9 flex justify-center flex-shrink-0">
                      {done ? (
                        <span className="w-[22px] h-[22px] rounded-full flex items-center justify-center text-white" style={{ background: "var(--deep)" }}>
                          <Check size={13} weight="bold" />
                        </span>
                      ) : (
                        <LessonIcon size={isLocked ? 16 : 22} style={{ color: isLocked ? "var(--foreground-muted)" : "var(--world-text)" }} />
                      )}
                    </span>
                    <span className="text-[15px] leading-snug flex-1 min-w-0"
                      style={{ color: isLocked ? "var(--foreground-muted)" : done ? "var(--foreground-secondary)" : "var(--foreground)", fontWeight: isNext ? 600 : 500 }}>
                      {lesson.title}{done && <span className="sr-only"> (done)</span>}
                    </span>
                    {isNext && (
                      <span className="text-[13px] font-semibold flex-shrink-0" style={{ color: "var(--world-text)" }}>
                        {started ? "Up next" : "Start here"}
                      </span>
                    )}
                  </>
                );
                const rowClass = "flex items-center gap-3.5 px-4 sm:px-5 py-2.5 min-h-12 border-t";
                return isLocked ? (
                  <div key={lesson.id} className={`${rowClass} cursor-not-allowed`} style={{ borderColor: "var(--border-light)" }}>{row}</div>
                ) : (
                  <Link key={lesson.id} href={`/learn/${courseSlug}/${lesson.slug}`} className={`${rowClass} hover:bg-card-secondary`}
                    style={{ borderColor: "var(--border-light)", background: isNext ? "color-mix(in srgb, var(--tint) 55%, transparent)" : undefined }}>
                    {row}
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
                    quizAttempts={moduleQuizAttempts.filter((a) => a.quiz_id === modQuiz.id)}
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
