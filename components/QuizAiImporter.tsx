"use client";
import { useState, useRef } from "react";
import {
  Sparkle,
  UploadSimple,
  DownloadSimple,
  X,
  Check,
  FileText,
  SpinnerGap,
} from "@phosphor-icons/react";
import { type QuestionType, decodeChoices } from "@/lib/questionTypes";
import { downloadQuizTemplate } from "@/lib/quizTemplate";

export interface ExtractedQuizQuestion {
  question: string;
  question_type: QuestionType;
  options: string[];
  correct_answer: string;
}

interface QuizAiImporterProps {
  onImport: (questions: ExtractedQuizQuestion[]) => Promise<void>;
}

const TYPE_LABELS: Record<QuestionType, string> = {
  multiple_choice: "Multiple choice",
  checkboxes: "Checkboxes",
  short_answer: "Short answer",
};

export default function QuizAiImporter({ onImport }: QuizAiImporterProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"file" | "paste">("file");
  const [file, setFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [extracted, setExtracted] = useState<ExtractedQuizQuestion[]>([]);
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetModal = () => {
    setFile(null);
    setPastedText("");
    setError("");
    setExtracted([]);
    setSelected({});
    setExtracting(false);
    setImporting(false);
  };

  const handleClose = () => {
    if (extracting || importing) return;
    setOpen(false);
    resetModal();
  };

  const handleExtract = async () => {
    setError("");
    if (mode === "file" && !file) {
      setError("Please choose a PDF, Word (.docx), or text file first.");
      return;
    }
    if (mode === "paste" && !pastedText.trim()) {
      setError("Please paste your quiz questions first.");
      return;
    }

    setExtracting(true);
    try {
      const formData = new FormData();
      if (mode === "file" && file) {
        formData.append("file", file);
      } else {
        formData.append("text", pastedText.trim());
      }

      const res = await fetch("/api/admin/quiz/extract", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.message || "Could not extract questions.");
        setExtracting(false);
        return;
      }

      const list: ExtractedQuizQuestion[] = Array.isArray(data?.questions) ? data.questions : [];
      if (list.length === 0) {
        setError("No quiz questions were detected in that document. Try using our template format.");
        setExtracting(false);
        return;
      }

      setExtracted(list);
      const sel: Record<number, boolean> = {};
      list.forEach((_, i) => {
        sel[i] = true;
      });
      setSelected(sel);
    } catch {
      setError("Network error while extracting questions. Please try again.");
    } finally {
      setExtracting(false);
    }
  };

  const selectedCount = extracted.filter((_, i) => selected[i]).length;

  const toggleAll = () => {
    const allChecked = selectedCount === extracted.length;
    const next: Record<number, boolean> = {};
    extracted.forEach((_, i) => {
      next[i] = !allChecked;
    });
    setSelected(next);
  };

  const handleConfirmImport = async () => {
    const toAdd = extracted.filter((_, i) => selected[i]);
    if (toAdd.length === 0) return;
    setImporting(true);
    setError("");
    try {
      await onImport(toAdd);
      setOpen(false);
      resetModal();
    } catch (e: any) {
      setError(e?.message || "Failed to save questions.");
      setImporting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-[13px] font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 border transition-colors"
        style={{
          background: "var(--card)",
          borderColor: "var(--border)",
          color: "var(--primary)",
        }}
      >
        <Sparkle size={14} weight="fill" />
        Import from File (AI)
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,0.45)" }}
          onClick={handleClose}
        >
          <div
            className="card w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between gap-3 px-5 py-4 border-b flex-wrap"
              style={{ borderColor: "var(--border)" }}
            >
              <div className="flex items-center gap-2">
                <Sparkle size={18} weight="fill" style={{ color: "var(--primary)" }} />
                <h3 className="font-bold text-[16px]" style={{ color: "var(--foreground)" }}>
                  AI Quiz Extractor
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={downloadQuizTemplate}
                  className="text-[12px] font-bold px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 border"
                  style={{
                    borderColor: "var(--border)",
                    background: "var(--background)",
                    color: "var(--foreground-secondary)",
                  }}
                >
                  <DownloadSimple size={14} weight="bold" />
                  Download Template (.txt)
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close modal"
                  className="p-1 rounded-lg"
                  style={{ color: "var(--foreground-muted)" }}
                >
                  <X size={18} weight="bold" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {extracted.length === 0 ? (
                <>
                  <p className="text-[14px]" style={{ color: "var(--foreground-secondary)" }}>
                    Upload a <strong>PDF</strong>, <strong>Word (.docx)</strong>, or <strong>TXT</strong> file containing your quiz questions (multiple choice, checkboxes, true/false, or short answer) — or paste them below. AI will extract every question, option, and answer for you to review before adding.
                  </p>

                  {/* Mode switch */}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => { setMode("file"); setError(""); }}
                      className="px-3.5 py-2 rounded-lg text-[13px] font-bold border"
                      style={{
                        borderColor: mode === "file" ? "var(--primary)" : "var(--border)",
                        background: mode === "file" ? "var(--primary-light)" : "var(--card)",
                        color: mode === "file" ? "var(--primary)" : "var(--foreground-secondary)",
                      }}
                    >
                      Upload File (PDF / Word / TXT)
                    </button>
                    <button
                      type="button"
                      onClick={() => { setMode("paste"); setError(""); }}
                      className="px-3.5 py-2 rounded-lg text-[13px] font-bold border"
                      style={{
                        borderColor: mode === "paste" ? "var(--primary)" : "var(--border)",
                        background: mode === "paste" ? "var(--primary-light)" : "var(--card)",
                        color: mode === "paste" ? "var(--primary)" : "var(--foreground-secondary)",
                      }}
                    >
                      Paste Quiz Text
                    </button>
                  </div>

                  {mode === "file" ? (
                    <div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.docx,.txt,.md,.csv,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                        onChange={(e) => {
                          setFile(e.target.files?.[0] || null);
                          setError("");
                        }}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full py-8 px-4 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-2 text-center transition-colors"
                        style={{
                          borderColor: file ? "var(--primary)" : "var(--border)",
                          background: "var(--background)",
                        }}
                      >
                        {file ? (
                          <>
                            <FileText size={28} weight="fill" style={{ color: "var(--primary)" }} />
                            <p className="text-[14px] font-bold" style={{ color: "var(--foreground)" }}>
                              {file.name}
                            </p>
                            <p className="text-[12px]" style={{ color: "var(--foreground-muted)" }}>
                              {(file.size / 1024).toFixed(0)} KB — click to choose a different file
                            </p>
                          </>
                        ) : (
                          <>
                            <UploadSimple size={28} weight="bold" style={{ color: "var(--primary)" }} />
                            <p className="text-[14px] font-bold" style={{ color: "var(--foreground)" }}>
                              Click to choose a PDF, Word (.docx), or TXT file
                            </p>
                            <p className="text-[12px]" style={{ color: "var(--foreground-muted)" }}>
                              Up to 15 MB. Works with our template or any standard quiz document.
                            </p>
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    <div>
                      <textarea
                        rows={8}
                        value={pastedText}
                        onChange={(e) => setPastedText(e.target.value)}
                        placeholder={`Paste your quiz questions here, e.g.:\n\nQ1. Which marker best reflects average blood sugar over 2–3 months?\nA) Fasting Insulin\nB) HbA1c\nC) Triglycerides\nAnswer: B`}
                        className="w-full px-3.5 py-2.5 rounded-xl border text-[14px] font-mono"
                        style={{
                          borderColor: "var(--border)",
                          background: "var(--background)",
                          color: "var(--foreground)",
                        }}
                      />
                    </div>
                  )}

                  {error && (
                    <div
                      className="text-[13px] px-3.5 py-2.5 rounded-lg"
                      style={{ background: "var(--danger-light)", color: "var(--danger)" }}
                    >
                      {error}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-[14px] font-semibold" style={{ color: "var(--foreground)" }}>
                      Extracted {extracted.length} question{extracted.length !== 1 ? "s" : ""} — review and confirm:
                    </p>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={toggleAll}
                        className="text-[13px] font-bold"
                        style={{ color: "var(--primary)" }}
                      >
                        {selectedCount === extracted.length ? "Deselect all" : "Select all"}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setExtracted([]); setError(""); }}
                        className="text-[13px] font-semibold"
                        style={{ color: "var(--foreground-muted)" }}
                      >
                        ← Upload different file
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div
                      className="text-[13px] px-3.5 py-2.5 rounded-lg"
                      style={{ background: "var(--danger-light)", color: "var(--danger)" }}
                    >
                      {error}
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {extracted.map((q, i) => {
                      const isChecked = !!selected[i];
                      const correctSet =
                        q.question_type === "checkboxes"
                          ? new Set(decodeChoices(q.correct_answer))
                          : new Set([q.correct_answer]);

                      return (
                        <label
                          key={i}
                          className="block rounded-xl p-3.5 border cursor-pointer transition-colors"
                          style={{
                            borderColor: isChecked ? "var(--primary)" : "var(--border)",
                            background: isChecked ? "var(--card)" : "var(--background)",
                            opacity: isChecked ? 1 : 0.6,
                          }}
                        >
                          <div className="flex items-start gap-2.5">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() =>
                                setSelected((prev) => ({ ...prev, [i]: !prev[i] }))
                              }
                              className="mt-1 flex-shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap mb-1">
                                <span
                                  className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                                  style={{
                                    background: "var(--primary-light)",
                                    color: "var(--primary)",
                                  }}
                                >
                                  {TYPE_LABELS[q.question_type]}
                                </span>
                                <span className="text-[12px]" style={{ color: "var(--foreground-muted)" }}>
                                  Q{i + 1}
                                </span>
                              </div>
                              <p className="text-[14px] font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>
                                {q.question}
                              </p>

                              {q.question_type === "short_answer" ? (
                                <p className="text-[13px]" style={{ color: "var(--success)" }}>
                                  Expected answer: <strong>{q.correct_answer || "(blank — edit after adding)"}</strong>
                                </p>
                              ) : (
                                <ul className="space-y-1">
                                  {q.options.map((opt, oi) => {
                                    const isAns = correctSet.has(opt);
                                    return (
                                      <li
                                        key={oi}
                                        className="text-[13px] flex items-center gap-1.5"
                                        style={{
                                          color: isAns ? "var(--success)" : "var(--foreground-secondary)",
                                          fontWeight: isAns ? 700 : 400,
                                        }}
                                      >
                                        {isAns ? (
                                          <Check size={14} weight="bold" className="flex-shrink-0" />
                                        ) : (
                                          <span className="w-3.5 inline-block text-center">•</span>
                                        )}
                                        <span>{opt}</span>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Footer */}
            <div
              className="flex items-center justify-end gap-2 px-5 py-3.5 border-t"
              style={{ borderColor: "var(--border)", background: "var(--background)" }}
            >
              <button
                type="button"
                onClick={handleClose}
                disabled={extracting || importing}
                className="px-4 py-2 rounded-xl text-[14px] font-semibold border"
                style={{
                  borderColor: "var(--border)",
                  color: "var(--foreground-secondary)",
                  background: "var(--card)",
                }}
              >
                Cancel
              </button>

              {extracted.length === 0 ? (
                <button
                  type="button"
                  onClick={handleExtract}
                  disabled={extracting}
                  className="px-4 py-2 rounded-xl text-white text-[14px] font-bold primary-gradient inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  {extracting ? (
                    <>
                      <SpinnerGap size={16} weight="bold" className="animate-spin" />
                      Extracting questions...
                    </>
                  ) : (
                    <>
                      <Sparkle size={15} weight="fill" />
                      Extract Questions with AI
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={importing || selectedCount === 0}
                  className="px-4 py-2 rounded-xl text-white text-[14px] font-bold primary-gradient inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  {importing
                    ? "Adding to quiz..."
                    : `Add ${selectedCount} Question${selectedCount !== 1 ? "s" : ""} to Quiz`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
