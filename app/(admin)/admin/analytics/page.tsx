import { createAdminClient } from "@/lib/supabase/server";
import { getActor } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Users, WarningCircle, CheckCircle, ChartLineUp } from "@phosphor-icons/react/ssr";
import StatCard from "@/components/StatCard";
import PageHeader from "@/components/ui/PageHeader";
import { getModuleDripStatus } from "@/lib/drip";
import AnalyticsBoard, {
  type CourseBottleneck,
  type EnrollmentStatusCategory,
  type LearnerAnalyticsRow,
  type LearnerCourseProgress,
  type LearnerTestAttempt,
} from "./AnalyticsBoard";

export const metadata = { title: "Learner Progress & Analytics" };
export const dynamic = "force-dynamic";

const STALLED_DAYS_THRESHOLD = 7;

export default async function AdminAnalyticsPage() {
  const actor = await getActor();
  if (!actor) redirect("/login");
  if (actor.role !== "admin") redirect("/my-learning");

  const admin = await createAdminClient();

  const quizAttemptsPromise = (async () => {
    const full = await admin
      .from("quiz_attempts")
      .select("id, patient_id, quiz_id, score, total_questions, percentage, passed, attempted_at")
      .order("attempted_at", { ascending: false });
    if (!full.error) return full;
    return admin
      .from("quiz_attempts")
      .select("id, patient_id, quiz_id, score, attempted_at")
      .order("attempted_at", { ascending: false });
  })();

  const assessmentAttemptsPromise = (async () => {
    const full = await admin
      .from("assessment_attempts")
      .select("id, patient_id, assessment_id, score, total_questions, percentage, passed, attempted_at")
      .order("attempted_at", { ascending: false });
    if (!full.error) return full;
    return admin
      .from("assessment_attempts")
      .select("id, patient_id, assessment_id, score, passed, attempted_at")
      .order("attempted_at", { ascending: false });
  })();

  const [
    { data: patients },
    { data: courses },
    { data: modules },
    { data: lessons },
    { data: enrollments },
    { data: progress },
    { data: quizzes },
    { data: quizQuestions },
    { data: quizAttempts },
    { data: assessments },
    { data: assessmentQuestions },
    { data: assessmentAttempts },
    { data: assignments },
    { data: assignmentSubmissions },
  ] = await Promise.all([
    admin.from("patients").select("id, name, email, access_type, created_at").eq("role", "patient").order("name"),
    admin.from("courses").select("id, title, published").order("created_at"),
    admin.from("modules").select("id, course_id, title, order, drip_days").order("order"),
    admin.from("lessons").select("id, module_id, title, order").order("order"),
    admin.from("enrollments").select("id, patient_id, course_id, status, enrolled_at, completed_at").in("status", ["active", "completed"]),
    admin.from("lesson_progress").select("enrollment_id, lesson_id, completed, completed_at"),
    admin.from("quizzes").select("id, title, lesson_id, module_id"),
    admin.from("quiz_questions").select("quiz_id"),
    quizAttemptsPromise,
    admin.from("assessments").select("id, title, module_id, pass_threshold"),
    admin.from("assessment_questions").select("assessment_id"),
    assessmentAttemptsPromise,
    admin.from("assignments").select("id, title, lesson_id"),
    admin.from("assignment_submissions").select("patient_id, assignment_id, status, submitted_at"),
  ]);

  const nowMs = Date.now();

  // Build ordered course -> modules -> lessons structure
  const courseById = new Map((courses || []).map((c: any) => [c.id, c]));
  const modsByCourse = new Map<string, any[]>();
  const modToCourse = new Map<string, string>();
  for (const m of modules || []) {
    modToCourse.set(m.id, m.course_id);
    if (!modsByCourse.has(m.course_id)) modsByCourse.set(m.course_id, []);
    modsByCourse.get(m.course_id)!.push(m);
  }
  for (const arr of modsByCourse.values()) arr.sort((a, b) => a.order - b.order);

  const lessonsByMod = new Map<string, any[]>();
  const lessonToCourse = new Map<string, string>();
  for (const l of lessons || []) {
    const cid = modToCourse.get(l.module_id);
    if (cid) lessonToCourse.set(l.id, cid);
    if (!lessonsByMod.has(l.module_id)) lessonsByMod.set(l.module_id, []);
    lessonsByMod.get(l.module_id)!.push(l);
  }
  for (const arr of lessonsByMod.values()) arr.sort((a, b) => a.order - b.order);

  // Index lesson_progress by enrollment_id
  const progressByEnrollment = new Map<string, any[]>();
  for (const p of progress || []) {
    if (!progressByEnrollment.has(p.enrollment_id)) progressByEnrollment.set(p.enrollment_id, []);
    progressByEnrollment.get(p.enrollment_id)!.push(p);
  }

  // Index quiz / assessment / assignment metadata to courseId
  const quizToCourse = new Map<string, { courseId: string; title: string }>();
  for (const q of quizzes || []) {
    const cid = q.lesson_id ? lessonToCourse.get(q.lesson_id) : q.module_id ? modToCourse.get(q.module_id) : undefined;
    if (cid) quizToCourse.set(q.id, { courseId: cid, title: q.title });
  }
  const assessToCourse = new Map<string, { courseId: string; title: string }>();
  for (const a of assessments || []) {
    const cid = modToCourse.get(a.module_id);
    if (cid) assessToCourse.set(a.id, { courseId: cid, title: a.title });
  }
  const assignToCourse = new Map<string, { courseId: string; title: string }>();
  for (const a of assignments || []) {
    const cid = lessonToCourse.get(a.lesson_id);
    if (cid) assignToCourse.set(a.id, { courseId: cid, title: a.title });
  }

  // Count questions per quiz and per assessment so we always have accurate percentages
  const quizQuestionCount = new Map<string, number>();
  for (const qq of (quizQuestions as any[]) || []) {
    quizQuestionCount.set(qq.quiz_id, (quizQuestionCount.get(qq.quiz_id) || 0) + 1);
  }
  const assessQuestionCount = new Map<string, number>();
  for (const aq of (assessmentQuestions as any[]) || []) {
    assessQuestionCount.set(aq.assessment_id, (assessQuestionCount.get(aq.assessment_id) || 0) + 1);
  }

  // Per-patient full test history + latest failed quiz/assessment/assignment alerts per course
  const testHistoryByPatient = new Map<string, LearnerTestAttempt[]>();
  const failedQuizAlerts = new Map<string, string[]>(); // `${patientId}:${courseId}` -> alerts

  // Count total attempts per (patient, quiz) so we can label Attempt #1, #2, ...
  const quizAttemptTotals = new Map<string, number>();
  for (const qa of (quizAttempts as any[]) || []) {
    const k = `${qa.patient_id}:${qa.quiz_id}`;
    quizAttemptTotals.set(k, (quizAttemptTotals.get(k) || 0) + 1);
  }
  const quizAttemptSeen = new Map<string, number>();
  for (const qa of (quizAttempts as any[]) || []) {
    const k = `${qa.patient_id}:${qa.quiz_id}`;
    const seenIdx = quizAttemptSeen.get(k) || 0;
    quizAttemptSeen.set(k, seenIdx + 1);
    const totalForPair = quizAttemptTotals.get(k) || 1;
    const attemptNumber = totalForPair - seenIdx;

    const totalQ = qa.total_questions && qa.total_questions > 0
      ? qa.total_questions
      : (quizQuestionCount.get(qa.quiz_id) || 0);
    const pct =
      typeof qa.percentage === "number" && qa.total_questions > 0
        ? qa.percentage
        : totalQ > 0
          ? Math.round(((qa.score ?? 0) / totalQ) * 100)
          : 0;
    const passed = typeof qa.passed === "boolean" && qa.total_questions > 0 ? qa.passed : pct >= 70;
    const info = quizToCourse.get(qa.quiz_id);
    const courseTitle = info ? (courseById.get(info.courseId)?.title || "Course") : "Course";

    if (!testHistoryByPatient.has(qa.patient_id)) testHistoryByPatient.set(qa.patient_id, []);
    testHistoryByPatient.get(qa.patient_id)!.push({
      id: qa.id || `qa-${k}-${seenIdx}`,
      kind: "quiz",
      title: info?.title || "Quiz",
      courseId: info?.courseId || "",
      courseTitle,
      attemptNumber,
      score: qa.score ?? 0,
      total: totalQ,
      pct,
      passed,
      attemptedAt: qa.attempted_at,
    });

    // Latest attempt failed -> surface alert
    if (seenIdx === 0 && !passed && info) {
      const ck = `${qa.patient_id}:${info.courseId}`;
      if (!failedQuizAlerts.has(ck)) failedQuizAlerts.set(ck, []);
      failedQuizAlerts.get(ck)!.push(`Quiz below 70%: "${info.title}" (${pct}%)`);
    }
  }

  const assessAttemptTotals = new Map<string, number>();
  for (const aa of (assessmentAttempts as any[]) || []) {
    const k = `${aa.patient_id}:${aa.assessment_id}`;
    assessAttemptTotals.set(k, (assessAttemptTotals.get(k) || 0) + 1);
  }
  const assessAttemptSeen = new Map<string, number>();
  for (const aa of (assessmentAttempts as any[]) || []) {
    const k = `${aa.patient_id}:${aa.assessment_id}`;
    const seenIdx = assessAttemptSeen.get(k) || 0;
    assessAttemptSeen.set(k, seenIdx + 1);
    const totalForPair = assessAttemptTotals.get(k) || 1;
    const attemptNumber = totalForPair - seenIdx;

    const totalQ = aa.total_questions && aa.total_questions > 0
      ? aa.total_questions
      : (assessQuestionCount.get(aa.assessment_id) || 0);
    const pct =
      typeof aa.percentage === "number" && aa.total_questions > 0
        ? aa.percentage
        : totalQ > 0
          ? Math.round(((aa.score ?? 0) / totalQ) * 100)
          : 0;
    const passed = Boolean(aa.passed);
    const info = assessToCourse.get(aa.assessment_id);
    const courseTitle = info ? (courseById.get(info.courseId)?.title || "Course") : "Course";

    if (!testHistoryByPatient.has(aa.patient_id)) testHistoryByPatient.set(aa.patient_id, []);
    testHistoryByPatient.get(aa.patient_id)!.push({
      id: aa.id || `aa-${k}-${seenIdx}`,
      kind: "assessment",
      title: info?.title || "Assessment",
      courseId: info?.courseId || "",
      courseTitle,
      attemptNumber,
      score: aa.score ?? 0,
      total: totalQ,
      pct,
      passed,
      attemptedAt: aa.attempted_at,
    });

    if (seenIdx === 0 && !passed && info) {
      const ck = `${aa.patient_id}:${info.courseId}`;
      if (!failedQuizAlerts.has(ck)) failedQuizAlerts.set(ck, []);
      failedQuizAlerts.get(ck)!.push(`Assessment below 70%: "${info.title}" (${pct}%)`);
    }
  }
  for (const arr of testHistoryByPatient.values()) {
    arr.sort((a, b) => new Date(b.attemptedAt).getTime() - new Date(a.attemptedAt).getTime());
  }
  for (const sub of assignmentSubmissions || []) {
    if (sub.status === "needs_revision") {
      const info = assignToCourse.get(sub.assignment_id);
      if (info) {
        const ck = `${sub.patient_id}:${info.courseId}`;
        if (!failedQuizAlerts.has(ck)) failedQuizAlerts.set(ck, []);
        failedQuizAlerts.get(ck)!.push(`Assignment needs revision: "${info.title}"`);
      }
    }
  }

  // Group enrollments by patient (deduplicating same patient+course by keeping completed or newest)
  const enrByPatient = new Map<string, any[]>();
  for (const e of enrollments || []) {
    if (!enrByPatient.has(e.patient_id)) enrByPatient.set(e.patient_id, []);
    enrByPatient.get(e.patient_id)!.push(e);
  }

  // Track course-level drop-off stats
  const courseStats = new Map<
    string,
    { enrolled: number; completed: number; stuck: number; pctSum: number; dropOffCounts: Map<string, number> }
  >();
  for (const c of courses || []) {
    courseStats.set(c.id, { enrolled: 0, completed: 0, stuck: 0, pctSum: 0, dropOffCounts: new Map() });
  }

  const learnerRows: LearnerAnalyticsRow[] = [];
  let totalEnrollmentsCount = 0;
  let totalCompletedEnrollments = 0;
  let totalPctSum = 0;
  let totalStuckLearners = 0;

  for (const p of patients || []) {
    const rawEnrs = enrByPatient.get(p.id) || [];
    // Deduplicate by course_id (prefer completed, otherwise latest)
    const byCourse = new Map<string, any>();
    for (const e of rawEnrs) {
      const prev = byCourse.get(e.course_id);
      if (!prev || (prev.status !== "completed" && e.status === "completed")) {
        byCourse.set(e.course_id, e);
      }
    }

    const courseProgressList: LearnerCourseProgress[] = [];
    let learnerLatestMs = 0;

    for (const e of byCourse.values()) {
      const course = courseById.get(e.course_id);
      if (!course) continue;
      const cMods = modsByCourse.get(e.course_id) || [];
      const allCourseLessons = cMods.flatMap((m) =>
        (lessonsByMod.get(m.id) || []).map((l) => ({ ...l, mod: m }))
      );
      const totalLessons = allCourseLessons.length;

      const progRows = progressByEnrollment.get(e.id) || [];
      const completedSet = new Set(progRows.filter((r) => r.completed).map((r) => r.lesson_id));
      const completedLessons = e.status === "completed" ? totalLessons : completedSet.size;
      const pct = totalLessons > 0 ? Math.min(100, Math.round((completedLessons / totalLessons) * 100)) : 0;

      // Latest lesson completion timestamp
      let lastActMs = 0;
      for (const r of progRows) {
        if (r.completed_at) {
          const t = new Date(r.completed_at).getTime();
          if (t > lastActMs) lastActMs = t;
        }
      }
      if (e.completed_at) {
        const t = new Date(e.completed_at).getTime();
        if (t > lastActMs) lastActMs = t;
      }
      const enrolledMs = e.enrolled_at ? new Date(e.enrolled_at).getTime() : nowMs;
      const refMs = lastActMs || enrolledMs;
      const daysSinceActivity = Math.max(0, Math.floor((nowMs - refMs) / 86_400_000));
      if (lastActMs > learnerLatestMs) learnerLatestMs = lastActMs;

      // Determine current / next lesson (respecting drip schedule)
      let currentModuleTitle: string | null = null;
      let currentLessonTitle: string | null = null;
      let nextLockedDays: number | null = null;

      if (e.status !== "completed" && pct < 100) {
        for (const item of allCourseLessons) {
          if (completedSet.has(item.id)) continue;
          const drip = getModuleDripStatus(item.mod.drip_days, e.enrolled_at, false, nowMs);
          if (drip.locked) {
            if (nextLockedDays === null || drip.daysRemaining < nextLockedDays) {
              nextLockedDays = drip.daysRemaining;
            }
            continue;
          }
          currentModuleTitle = item.mod.title;
          currentLessonTitle = item.title;
          break;
        }
      }

      const alerts = failedQuizAlerts.get(`${p.id}:${e.course_id}`) || [];
      let statusCategory: EnrollmentStatusCategory = "on_track";
      let stuckReason: string | null = null;

      if (e.status === "completed" || (totalLessons > 0 && completedLessons >= totalLessons)) {
        statusCategory = "completed";
      } else if (!currentLessonTitle && nextLockedDays !== null) {
        statusCategory = "waiting_drip";
      } else if (alerts.length > 0) {
        statusCategory = "stuck";
        stuckReason = alerts[0];
      } else if (completedLessons === 0) {
        if (daysSinceActivity >= STALLED_DAYS_THRESHOLD) {
          statusCategory = "stuck";
          stuckReason = `Enrolled ${daysSinceActivity} days ago — hasn't started yet`;
        } else {
          statusCategory = "not_started";
        }
      } else if (daysSinceActivity >= STALLED_DAYS_THRESHOLD) {
        statusCategory = "stuck";
        stuckReason = `No progress for ${daysSinceActivity} days — stopped at "${currentLessonTitle}"`;
      } else {
        statusCategory = "on_track";
      }

      courseProgressList.push({
        enrollmentId: e.id,
        courseId: e.course_id,
        courseTitle: course.title,
        enrolledAt: e.enrolled_at,
        completedLessons,
        totalLessons,
        pct,
        statusCategory,
        stuckReason,
        currentModuleTitle,
        currentLessonTitle,
        lastActivityAt: lastActMs ? new Date(lastActMs).toISOString() : null,
        daysSinceActivity,
        dripUnlockDays: nextLockedDays,
        alerts: alerts.filter((a) => a !== stuckReason),
      });

      // Aggregate course stats
      const st = courseStats.get(e.course_id);
      if (st) {
        st.enrolled++;
        if (statusCategory === "completed") st.completed++;
        if (statusCategory === "stuck") st.stuck++;
        st.pctSum += pct;
        if (currentLessonTitle && statusCategory !== "completed" && completedLessons > 0) {
          const key = `${currentModuleTitle} → ${currentLessonTitle}`;
          st.dropOffCounts.set(key, (st.dropOffCounts.get(key) || 0) + 1);
        }
      }

      totalEnrollmentsCount++;
      totalPctSum += pct;
      if (statusCategory === "completed") totalCompletedEnrollments++;
    }

    const hasStuck = courseProgressList.some((c) => c.statusCategory === "stuck");
    if (hasStuck) totalStuckLearners++;

    let overallStatus: EnrollmentStatusCategory = "not_started";
    if (hasStuck) overallStatus = "stuck";
    else if (courseProgressList.length > 0 && courseProgressList.every((c) => c.statusCategory === "completed")) overallStatus = "completed";
    else if (courseProgressList.some((c) => c.statusCategory === "on_track")) overallStatus = "on_track";
    else if (courseProgressList.some((c) => c.statusCategory === "waiting_drip")) overallStatus = "waiting_drip";

    const avgPct =
      courseProgressList.length > 0
        ? Math.round(courseProgressList.reduce((a, b) => a + b.pct, 0) / courseProgressList.length)
        : 0;

    learnerRows.push({
      patientId: p.id,
      name: p.name || p.email?.split("@")[0] || "Learner",
      email: p.email || "",
      accessType: p.access_type || "single_course",
      lastActivityAt: learnerLatestMs ? new Date(learnerLatestMs).toISOString() : null,
      daysSinceActivity: learnerLatestMs ? Math.floor((nowMs - learnerLatestMs) / 86_400_000) : null,
      avgPct,
      hasStuck,
      overallStatus,
      courses: courseProgressList,
      testHistory: testHistoryByPatient.get(p.id) || [],
    });
  }

  // Sort learners: Stuck first, then On Track, then Not Started, then Completed
  const priority: Record<EnrollmentStatusCategory, number> = {
    stuck: 0,
    on_track: 1,
    not_started: 2,
    waiting_drip: 3,
    completed: 4,
  };
  learnerRows.sort((a, b) => priority[a.overallStatus] - priority[b.overallStatus] || a.name.localeCompare(b.name));

  const courseBottlenecks: CourseBottleneck[] = (courses || [])
    .map((c: any) => {
      const st = courseStats.get(c.id)!;
      let topLesson: string | null = null;
      let topCount = 0;
      for (const [label, cnt] of st.dropOffCounts.entries()) {
        if (cnt > topCount) {
          topCount = cnt;
          topLesson = label;
        }
      }
      return {
        courseId: c.id,
        courseTitle: c.title,
        enrolledCount: st.enrolled,
        completedCount: st.completed,
        stuckCount: st.stuck,
        avgPct: st.enrolled > 0 ? Math.round(st.pctSum / st.enrolled) : 0,
        topDropOffLesson: topLesson,
        topDropOffCount: topCount,
      };
    })
    .sort((a, b) => b.enrolledCount - a.enrolledCount);

  const avgCompletionPct =
    totalEnrollmentsCount > 0 ? Math.round(totalPctSum / totalEnrollmentsCount) : 0;

  return (
    <div className="p-5 sm:p-8 max-w-6xl mx-auto">
      <PageHeader
        title="Learner Progress & Insights"
        description="Track what every learner is studying, who is stuck or stalled for 7+ days, and where learners drop off."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Total learners"
          value={learnerRows.length}
          icon={<Users size={26} weight="fill" />}
          accent="teal"
        />
        <StatCard
          label="Needs attention"
          value={totalStuckLearners}
          icon={<WarningCircle size={26} weight="fill" />}
          accent="rose"
          highlight={totalStuckLearners > 0}
        />
        <StatCard
          label="Avg completion"
          value={`${avgCompletionPct}%`}
          icon={<ChartLineUp size={26} weight="fill" />}
          accent="blue"
        />
        <StatCard
          label="Completed courses"
          value={totalCompletedEnrollments}
          icon={<CheckCircle size={26} weight="fill" />}
          accent="purple"
        />
      </div>

      <AnalyticsBoard learners={learnerRows} courseBottlenecks={courseBottlenecks} />
    </div>
  );
}
