"use client";
import { useState, useRef, useEffect } from "react";
import { Sparkle, X, PaperPlaneRight, ArrowSquareOut, BookOpen } from "@phosphor-icons/react";
import Link from "next/link";

interface SourceItem {
  id: string;
  title: string;
  heading: string | null;
  badge: string;
  url: string | null;
  excerpt: string;
}

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  sources?: SourceItem[];
}

const STARTERS = [
  "What does Dr. Hyman say about insulin resistance?",
  "How does gut health connect to autoimmune conditions?",
  "Key lifestyle steps for lowering cholesterol naturally",
];

export default function AskClpAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const ask = async (textOverride?: string) => {
    const q = (textOverride ?? input).trim();
    if (!q || loading) return;
    setInput("");
    const nextHistory = [...messages, { role: "user" as const, text: q }];
    setMessages(nextHistory);
    setLoading(true);

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: q,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: data.message || "Something went wrong. Please try again." },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: data.answer, sources: data.sources || [] },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: "Network error — please check your connection and try again." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="print-hidden fixed bottom-5 right-5 z-30 px-4 py-3 rounded-full text-white text-[15px] font-bold shadow-lg primary-gradient inline-flex items-center gap-2 transition-transform hover:scale-105"
          aria-label="Open Ask CLP AI Assistant"
        >
          <Sparkle size={17} weight="fill" />
          <span>Ask CLP AI</span>
        </button>
      )}

      {open && (
        <div
          className="print-hidden fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-md h-[78vh] max-h-[640px] card shadow-2xl flex flex-col overflow-hidden"
          style={{ border: "1px solid var(--border)" }}
        >
          <div
            className="px-4 py-3.5 flex items-center justify-between gap-2"
            style={{ background: "var(--primary)", color: "var(--on-primary)" }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Sparkle size={18} weight="fill" />
              <div className="leading-tight">
                <div className="text-[15px] font-bold">Ask CLP AI</div>
                <div className="text-[13px] opacity-85">CLP Courses · Dr. Mark Hyman · LP Insight</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg hover:bg-white/10"
              aria-label="Close assistant"
            >
              <X size={16} weight="bold" />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="space-y-3">
                <p className="text-[13px] leading-relaxed" style={{ color: "var(--foreground-secondary)" }}>
                  Ask any question about functional medicine, plant-based nutrition, or your courses. Answers draw from your CLP courses, Dr. Mark Hyman&apos;s library, and LP Insight research.
                </p>
                <div className="space-y-2">
                  {STARTERS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => ask(s)}
                      className="w-full text-left text-[13px] px-3 py-2.5 rounded-xl border-2 transition-colors"
                      style={{
                        borderColor: "var(--border)",
                        background: "var(--card-secondary)",
                        color: "var(--foreground)",
                      }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, idx) => (
              <div key={idx} className={m.role === "user" ? "flex justify-end" : "space-y-2"}>
                <div
                  className="rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap max-w-[92%]"
                  style={
                    m.role === "user"
                      ? { background: "var(--primary)", color: "var(--on-primary)" }
                      : { background: "var(--card-secondary)", color: "var(--foreground)" }
                  }
                >
                  {m.text}
                </div>

                {m.role === "assistant" && m.sources && m.sources.length > 0 && (
                  <div className="space-y-1.5 pl-1">
                    <div className="text-[13px] font-bold uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>
                      Sources referenced ({m.sources.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {m.sources.slice(0, 5).map((src) => {
                        const isExternal = src.url?.startsWith("http");
                        const chipStyle = {
                          borderColor: "var(--border)",
                          background: "var(--card)",
                          color: "var(--foreground-secondary)",
                        };
                        if (src.url && isExternal) {
                          return (
                            <a
                              key={src.id}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[13px] hover:underline max-w-full"
                              style={chipStyle}
                              title={src.title}
                            >
                              <span className="font-bold" style={{ color: "var(--primary)" }}>{src.badge}:</span>
                              <span className="truncate max-w-[160px]">{src.title}</span>
                              <ArrowSquareOut size={11} className="flex-shrink-0" />
                            </a>
                          );
                        }
                        if (src.url) {
                          return (
                            <Link
                              key={src.id}
                              href={src.url}
                              onClick={() => setOpen(false)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[13px] hover:underline max-w-full"
                              style={chipStyle}
                            >
                              <BookOpen size={11} style={{ color: "var(--primary)" }} />
                              <span className="truncate max-w-[180px]">{src.title}</span>
                            </Link>
                          );
                        }
                        return (
                          <span
                            key={src.id}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[13px] max-w-full"
                            style={chipStyle}
                          >
                            <span className="font-bold" style={{ color: "var(--primary)" }}>{src.badge}:</span>
                            <span className="truncate max-w-[160px]">{src.title}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="text-[13px] px-3 py-2 rounded-xl inline-block" style={{ background: "var(--card-secondary)", color: "var(--foreground-muted)" }}>
                Searching Dr. Hyman, LP Insight &amp; CLP courses…
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask();
            }}
            className="p-3 border-t flex items-center gap-2"
            style={{ borderColor: "var(--border)", background: "var(--card)" }}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a clinical or course question…"
              className="flex-1 px-3.5 py-2 rounded-xl border-2 text-[13px]"
              style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--foreground)" }}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2.5 rounded-xl text-white primary-gradient disabled:opacity-40"
              aria-label="Send question"
            >
              <PaperPlaneRight size={15} weight="fill" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
