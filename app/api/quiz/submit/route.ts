import { createClient } from "@/lib/supabase/server";
import { isCorrect, type QuestionType } from "@/lib/questionTypes";
import { NextResponse } from "next/server";

const QUIZ_PASS_THRESHOLD = 70;

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const { quizId, answers } = await request.json();

  const { data: patient } = await supabase
    .from("patients").select("id").eq("auth_user_id", user.id).maybeSingle();
  if (!patient) return NextResponse.json({ message: "No profile" }, { status: 403 });

  const { data: questions } = await supabase
    .from("quiz_questions")
    .select("id, question_type, correct_answer")
    .eq("quiz_id", quizId);

  if (!questions) return NextResponse.json({ message: "Quiz not found" }, { status: 404 });

  const score = questions.reduce((acc, q) => {
    const type = (q.question_type ?? "multiple_choice") as QuestionType;
    return isCorrect(type, q.correct_answer, answers?.[q.id]) ? acc + 1 : acc;
  }, 0);
  const total = questions.length;
  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
  const passed = percentage >= QUIZ_PASS_THRESHOLD;

  // Try inserting with extended columns first; fall back cleanly if migration 029 hasn't been run yet
  const fullInsert = await supabase
    .from("quiz_attempts")
    .insert({
      patient_id: patient.id,
      quiz_id: quizId,
      score,
      total_questions: total,
      percentage,
      passed,
      answers,
    })
    .select("id, attempted_at")
    .single();

  let attemptRow = fullInsert.data;
  if (fullInsert.error) {
    const fallbackInsert = await supabase
      .from("quiz_attempts")
      .insert({
        patient_id: patient.id,
        quiz_id: quizId,
        score,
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
    percentage,
    passed,
    attempted_at: attemptRow?.attempted_at ?? new Date().toISOString(),
  });
}
