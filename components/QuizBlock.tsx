"use client";
import { useState } from "react";
import { Notebook, Check, X, Circle, CheckCircle, ArrowCounterClockwise, ClockCounterClockwise } from "@phosphor-icons/react";
import {
  type QuestionType,
  decodeChoices,
  isAnswered,
  isCorrect,
} from "@/lib/questionTypes";
import { quizImageUrl } from "@/lib/quizImages";

const PASS_THRESHOLD = 70;

export interface QuizAttemptRecord {
  id: string;
  score: number;
  total_questions?: number;
  percentage?: number;
  passed?: boolean;
  answers?: Record<string, string | string[]> | null;
  attempted_at: string;
}

interface Question {
  id: string;
  question: string;
  question_type: QuestionType;
  options: string[];
  correct_answer: string;
  image_path?: string | null;
}

interface QuizBlockProps {
  quizId: string;
  title: string;
  questions: Question[];
  patientId: string;
  /** Saved attempts for this learner & quiz, newest first. */
  initialAttempts?: QuizAttemptRecord[];
  /**
   * "preview" scores locally and never calls the submit API - used by the
   * staff course-preview screen, which has no real enrollment/attempt to
   * record against. Defaults to the normal graded flow.
   */
  mode?: "live" | "preview";
}

/** string for multiple choice and short answer, string[] for checkboxes. */
type Answer = string | string[];

function normalizeAttempt(a: QuizAttemptRecord, questionCount: number) {
  const total = a.total_questions && a.total_questions > 0 ? a.total_questions : questionCount;
  const pct =
    typeof a.percentage === "number" && a.total_questions && a.total_questions > 0
      ? a.percentage
      : total > 0
        ? Math.round((a.score / total) * 100)
        : 0;
  const passed = typeof a.passed === "boolean" && a.total_questions && a.total_questions > 0
    ? a.passed
    : pct >= PASS_THRESHOLD;
  return { ...a, total, pct, passed };
}

function formatAttemptDate(iso: string) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function QuizBlock({
  quizId,
  title,
  questions,
  initialAttempts = [],
  mode = "live",
}: QuizBlockProps) {
  const [attempts, setAttempts] = useState<QuizAttemptRecord[]>(initialAttempts);
  const latestSaved = attempts.length > 0 ? normalizeAttempt(attempts[0], questions.length) : null;

  const [answers, setAnswers] = useState<Record<string, Answer>>(
    () => (latestSaved?.answers as Record<string, Answer>) || {}
  );
  // If the learner already has a saved attempt, show their saved result right away
  const [taking, setTaking] = useState<boolean>(!latestSaved);
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // Older rows predate question_type; they were all multiple choice.
  const typeOf = (q: Question): QuestionType => q.question_type ?? "multiple_choice";

  const answeredCount = questions.filter((q) => isAnswered(typeOf(q), answers[q.id])).length;
  const allAnswered = answeredCount === questions.length;

  const handleSubmit = async () => {
    if (!allAnswered) return;
    setSubmitError("");

    if (mode === "preview") {
      const correctCount = questions.filter((q) => isCorrect(typeOf(q), q.correct_answer, answers[q.id])).length;
      const pct = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
      const previewAttempt: QuizAttemptRecord = {
        id: `preview-${Date.now()}`,
        score: correctCount,
        total_questions: questions.length,
        percentage: pct,
        passed: pct >= PASS_THRESHOLD,
        answers: { ...answers },
        attempted_at: new Date().toISOString(),
      };
      setAttempts((prev) => [previewAttempt, ...prev]);
      setTaking(false);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/quiz/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quizId, answers }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data?.message || "Could not save your quiz attempt. Please try again.");
        setLoading(false);
        return;
      }

      const savedAttempt: QuizAttemptRecord = {
        id: data.id || `attempt-${Date.now()}`,
        score: data.score ?? 0,
        total_questions: data.total ?? questions.length,
        percentage: data.percentage ?? (questions.length > 0 ? Math.round(((data.score ?? 0) / questions.length) * 100) : 0),
        passed: data.passed ?? ((data.percentage ?? 0) >= PASS_THRESHOLD),
        answers: { ...answers },
        attempted_at: data.attempted_at || new Date().toISOString(),
      };
      setAttempts((prev) => [savedAttempt, ...prev]);
      setTaking(false);
    } catch {
      setSubmitError("Network error while saving your quiz. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleRetake = () => {
    setAnswers({});
    setSubmitError("");
    setTaking(true);
  };

  const toggleCheckbox = (questionId: string, option: string) => {
    setAnswers((prev) => {
      const current = Array.isArray(prev[questionId]) ? (prev[questionId] as string[]) : [];
      const next = current.includes(option)
        ? current.filter((o) => o !== option)
        : [...current, option];
      return { ...prev, [questionId]: next };
    });
  };

  const currentResult = attempts.length > 0 ? normalizeAttempt(attempts[0], questions.length) : null;
  const reviewAnswers = (currentResult?.answers as Record<string, Answer> | null) || answers;

  return (
    <div className="card p-6">
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <Notebook size={18} weight="fill" />
        <h3 className="font-bold" style={{ color: "var(--foreground)" }}>{title}</h3>
        <div className="ml-auto flex items-center gap-2">
          <span
            className="text-[12px] font-semibold px-2.5 py-0.5 rounded-full"
            style={{ background: "var(--card-secondary)", color: "var(--foreground-secondary)" }}
          >
            Pass {PASS_THRESHOLD}%
          </span>
          <span
            className="text-[13px] px-2 py-0.5 rounded-full"
            style={{ background: "var(--primary-light)", color: "var(--primary)" }}
          >
            {questions.length} question{questions.length !== 1 ? "s" : ""}
          </span>
        </div>
      </div>

      {!taking && currentResult ? (
        <div>
          <div
            className="rounded-xl p-5 mb-5 text-center"
            style={{ background: currentResult.passed ? "var(--success-light)" : "var(--danger-light)" }}
          >
            <p className="text-3xl font-bold mb-1" style={{ color: currentResult.passed ? "var(--success)" : "var(--danger)" }}>
              {currentResult.pct}%
            </p>
            <p className="text-[15px] font-bold mb-1" style={{ color: currentResult.passed ? "var(--success)" : "var(--danger)" }}>
              {currentResult.passed ? (
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle size={16} weight="fill" />
                  Passed! ({currentResult.score} of {currentResult.total} correct)
                </span>
              ) : (
                <>Score below {PASS_THRESHOLD}% ({currentResult.score} of {currentResult.total} correct)</>
              )}
            </p>
            <p className="text-[13px]" style={{ color: "var(--foreground-secondary)" }}>
              {currentResult.passed
                ? "Your score has been saved."
                : `You need at least ${PASS_THRESHOLD}% to pass. You can take a retest below — every attempt is saved.`}
            </p>

            {!currentResult.passed && (
              <button
                type="button"
                onClick={handleRetake}
                className="mt-4 px-5 py-2.5 rounded-xl text-white text-[14px] font-bold primary-gradient inline-flex items-center gap-1.5"
              >
                <ArrowCounterClockwise size={15} weight="bold" />
                Retake Quiz
              </button>
            )}
          </div>

          {/* Saved Attempt History */}
          {attempts.length > 0 && (
            <div
              className="rounded-xl p-4 mb-5 border"
              style={{ borderColor: "var(--border)", background: "var(--background)" }}
            >
              <p className="text-[13px] font-bold mb-2.5 flex items-center gap-1.5" style={{ color: "var(--foreground)" }}>
                <ClockCounterClockwise size={15} weight="bold" style={{ color: "var(--primary)" }} />
                Saved Test History ({attempts.length} attempt{attempts.length !== 1 ? "s" : ""})
              </p>
              <div className="space-y-1.5">
                {attempts.map((raw, idx) => {
                  const att = normalizeAttempt(raw, questions.length);
                  const attemptNumber = attempts.length - idx;
                  return (
                    <div
                      key={att.id || idx}
                      className="flex items-center justify-between gap-2 text-[13px] px-3 py-2 rounded-lg"
                      style={{ background: "var(--card)" }}
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold" style={{ color: "var(--foreground)" }}>
                          Attempt #{attemptNumber}
                        </span>
                        <span
                          className="text-[12px] font-bold px-2 py-0.5 rounded-full"
                          style={{
                            background: att.passed ? "var(--success-light)" : "var(--danger-light)",
                            color: att.passed ? "var(--success)" : "var(--danger)",
                          }}
                        >
                          {att.pct}% · {att.passed ? "Passed" : "Below 70%"}
                        </span>
                        <span style={{ color: "var(--foreground-secondary)" }}>
                          ({att.score}/{att.total})
                        </span>
                      </div>
                      <span className="text-[12px]" style={{ color: "var(--foreground-muted)" }}>
                        {formatAttemptDate(att.attempted_at)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Answer review (when answers were recorded on the latest attempt) */}
          {reviewAnswers && Object.keys(reviewAnswers).length > 0 && questions.map((q) => {
            const type = typeOf(q);
            const given = reviewAnswers[q.id];
            const right = isCorrect(type, q.correct_answer, given);

            return (
              <div key={q.id} className="mb-4">
                {q.image_path && (
                  <img src={quizImageUrl(q.image_path)} alt="" className="max-w-full sm:max-w-sm rounded-xl mb-2 border" style={{ borderColor: "var(--border)" }} />
                )}
                <p className="text-[15px] font-semibold mb-2" style={{ color: "var(--foreground)" }}>{q.question}</p>

                {type === "short_answer" ? (
                  <div
                    className="px-3 py-2 rounded-lg text-[15px]"
                    style={{
                      background: right ? "var(--success-light)" : "var(--danger-light)",
                      color: right ? "var(--primary)" : "var(--danger)",
                      border: `1px solid ${right ? "var(--secondary)" : "var(--danger-light)"}`,
                    }}
                  >
                    <span className="inline-flex items-center gap-2">
                      {right ? <Check size={14} weight="bold" /> : <X size={14} weight="bold" />}
                      You answered: {typeof given === "string" && given ? given : "(blank)"}
                    </span>
                    {!right && (
                      <p className="mt-1" style={{ color: "var(--foreground-secondary)" }}>
                        Expected: <strong>{q.correct_answer}</strong>
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1">
                    {q.options.map((opt) => {
                      const correctSet =
                        type === "checkboxes" ? decodeChoices(q.correct_answer) : [q.correct_answer];
                      const optIsCorrect = correctSet.includes(opt);
                      const optSelected = Array.isArray(given) ? given.includes(opt) : given === opt;

                      return (
                        <div
                          key={opt}
                          className="px-3 py-2 rounded-lg text-[15px] flex items-center gap-2"
                          style={{
                            background: optIsCorrect
                              ? "var(--success-light)"
                              : optSelected ? "var(--danger-light)" : "var(--card-secondary)",
                            color: optIsCorrect
                              ? "var(--primary)"
                              : optSelected ? "var(--danger)" : "var(--foreground-secondary)",
                            border: `1px solid ${
                              optIsCorrect
                                ? "var(--secondary)"
                                : optSelected ? "var(--danger-light)" : "var(--border)"
                            }`,
                          }}
                        >
                          <span className="inline-flex items-center gap-2">
                            {optIsCorrect ? (
                              <Check size={14} weight="bold" className="flex-shrink-0" />
                            ) : optSelected ? (
                              <X size={14} weight="bold" className="flex-shrink-0" />
                            ) : (
                              <Circle size={14} className="flex-shrink-0" />
                            )}
                            {opt}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div>
          {attempts.length > 0 && (
            <div
              className="text-[13px] px-3.5 py-2.5 rounded-xl mb-4 flex items-center justify-between gap-2"
              style={{ background: "var(--warning-light)", color: "var(--warning)" }}
            >
              <span>Retest #{attempts.length + 1} — previous attempt{attempts.length > 1 ? "s" : ""} saved.</span>
              <button
                type="button"
                onClick={() => setTaking(false)}
                className="font-bold underline"
              >
                View last result
              </button>
            </div>
          )}

          {questions.map((q, qi) => {
            const type = typeOf(q);
            const given = answers[q.id];

            return (
              <div key={q.id} className="mb-5">
                {q.image_path && (
                  <img src={quizImageUrl(q.image_path)} alt="" className="max-w-full sm:max-w-sm rounded-xl mb-2 border" style={{ borderColor: "var(--border)" }} />
                )}
                <p className="text-[15px] font-semibold mb-2" style={{ color: "var(--foreground)" }}>
                  {qi + 1}. {q.question}
                  {type === "checkboxes" && (
                    <span className="font-normal ml-1" style={{ color: "var(--foreground-muted)" }}>
                      (select all that apply)
                    </span>
                  )}
                </p>

                {type === "short_answer" ? (
                  <input
                    type="text"
                    value={typeof given === "string" ? given : ""}
                    onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                    placeholder="Type your answer"
                    className="w-full px-3 py-2 rounded-lg border text-[15px]"
                    style={{
                      borderColor: "var(--border)",
                      background: "var(--card-secondary)",
                      color: "var(--foreground)",
                    }}
                  />
                ) : (
                  <div className="space-y-2">
                    {q.options.map((opt) => {
                      const selected = Array.isArray(given) ? given.includes(opt) : given === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            type === "checkboxes"
                              ? toggleCheckbox(q.id, opt)
                              : setAnswers({ ...answers, [q.id]: opt })
                          }
                          aria-pressed={selected}
                          className="w-full text-left px-3 py-2 rounded-lg text-[15px] transition-all"
                          style={{
                            background: selected ? "var(--primary-light)" : "var(--card-secondary)",
                            color: selected ? "var(--primary)" : "var(--foreground-secondary)",
                            border: `1px solid ${selected ? "var(--secondary)" : "var(--border)"}`,
                          }}
                        >
                          <span className="inline-flex items-center gap-2">
                            {type === "checkboxes" &&
                              (selected ? <Check size={14} weight="bold" /> : <Circle size={14} />)}
                            {opt}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {submitError && (
            <p className="text-[13px] mb-3" style={{ color: "var(--danger)" }}>
              {submitError}
            </p>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading || !allAnswered}
            className="px-6 py-2.5 rounded-xl text-white text-[15px] font-bold primary-gradient disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? "Saving result..." : "Submit Quiz"}
          </button>
          {!allAnswered && (
            <p className="text-[13px] mt-2" style={{ color: "var(--foreground-muted)" }}>
              Answered {answeredCount} of {questions.length}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
