import { createClient } from "@/lib/supabase/server";
import { isCorrect, type QuestionType } from "@/lib/questionTypes";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const { assessmentId, enrollmentId, answers } = await request.json();

  const { data: patient } = await supabase.from("patients").select("id").eq("auth_user_id", user.id).single();

  const { data: assessment } = await supabase.from("assessments")
    .select("pass_threshold").eq("id", assessmentId).single();

  const { data: questions } = await supabase.from("assessment_questions")
    .select("id, question_type, correct_answer").eq("assessment_id", assessmentId);

  if (!questions || !assessment) return NextResponse.json({ message: "Assessment not found" }, { status: 404 });

  const score = questions.reduce((acc, q) => {
    const type = (q.question_type ?? "multiple_choice") as QuestionType;
    return isCorrect(type, q.correct_answer, answers?.[q.id]) ? acc + 1 : acc;
  }, 0);
  const total = questions.length;
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  const threshold = assessment.pass_threshold ?? 70;
  const passed = pct >= threshold;

  const fullInsert = await supabase
    .from("assessment_attempts")
    .insert({
      patient_id: patient?.id,
      assessment_id: assessmentId,
      enrollment_id: enrollmentId,
      score,
      total_questions: total,
      percentage: pct,
      passed,
      answers,
    })
    .select("id, attempted_at")
    .single();

  let attemptRow = fullInsert.data;
  if (fullInsert.error) {
    const fallbackInsert = await supabase
      .from("assessment_attempts")
      .insert({
        patient_id: patient?.id,
        assessment_id: assessmentId,
        enrollment_id: enrollmentId,
        score,
        passed,
        answers,
      })
      .select("id, attempted_at")
      .single();

    if (fallbackInsert.error) {
      return NextResponse.json({ message: fallbackInsert.error.message }, { status: 500 });
    }
    attemptRow = fallbackInsert.data;
  }

  return NextResponse.json({
    id: attemptRow?.id ?? crypto.randomUUID(),
    score,
    total,
    pct,
    percentage: pct,
    passed,
    attempted_at: attemptRow?.attempted_at ?? new Date().toISOString(),
  });
}
