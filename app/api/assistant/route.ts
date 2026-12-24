import { getActor } from "@/lib/auth";
import { searchCourseKnowledge, searchTursoKnowledge } from "@/lib/knowledgeSearch";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GEMINI_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash"];

export async function POST(request: Request) {
  const actor = await getActor();
  if (!actor) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const question = String(body.question || "").trim();
  const history: Array<{ role: string; text: string }> = Array.isArray(body.history)
    ? body.history.slice(-6)
    : [];

  if (!question || question.length < 2) {
    return NextResponse.json({ message: "Please enter a question." }, { status: 400 });
  }

  const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!geminiKey) {
    return NextResponse.json(
      { message: "AI Assistant is not configured yet (missing GEMINI_API_KEY)." },
      { status: 501 }
    );
  }

  // Search Dr. Mark Hyman + LP Insight (Turso) AND CLP Courses (Supabase) in parallel
  const [tursoSources, courseSources] = await Promise.all([
    searchTursoKnowledge(question, 8),
    searchCourseKnowledge(question, 3),
  ]);

  const allSources = [...courseSources, ...tursoSources];

  const contextBlock = allSources.length > 0
    ? allSources
        .map(
          (s, i) =>
            `[Source ${i + 1} | ${s.badge} | "${s.title}"${s.heading ? ` — ${s.heading}` : ""}]\n${s.content}`
        )
        .join("\n\n")
    : "No exact matching passages were found in the knowledge base; answer using general evidence-based functional medicine & plant-based nutrition knowledge and note that no specific library excerpt matched.";

  const systemInstruction = `You are the Clinic Living Plus (CLP) Learning Hub Assistant.
You help learners, patients, and doctors understand functional medicine, plant-based nutrition, and Clinic Living Plus protocols.
Always ground your answer in the provided KNOWLEDGE BASE EXCERPTS (which include CLP Courses, Dr. Mark Hyman's functional medicine articles, and LP Insight nutrition/clinical research) whenever relevant.
- Be clear, structured (use short headings or bullet points), warm, and practical.
- Mention which sources you drew from naturally (e.g., "According to Dr. Mark Hyman's article on..." or "In the CLP course...").
- Never fabricate studies, citations, or dosages not supported by the excerpts.
- Keep answers concise (150–350 words unless the user asks for a deep dive).
- For personal medical/dosing questions, remind the user to confirm with their Clinic Living Plus care team.`;

  const contents: any[] = [];
  for (const turn of history) {
    if (!turn?.text) continue;
    contents.push({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: String(turn.text).slice(0, 1200) }],
    });
  }
  contents.push({
    role: "user",
    parts: [
      {
        text: `KNOWLEDGE BASE EXCERPTS:\n${contextBlock}\n\nUSER QUESTION:\n${question}`,
      },
    ],
  });

  let answer = "";
  let lastError = "";
  for (const model of GEMINI_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents,
            generationConfig: { temperature: 0.3, maxOutputTokens: 1200 },
          }),
          signal: AbortSignal.timeout(30000),
        }
      );
      if (!res.ok) {
        lastError = `HTTP ${res.status}`;
        continue;
      }
      const data = await res.json();
      const text = (data?.candidates?.[0]?.content?.parts || [])
        .map((p: any) => p.text || "")
        .join("")
        .trim();
      if (text) {
        answer = text;
        break;
      }
    } catch (err: any) {
      lastError = err?.message || "request failed";
    }
  }

  if (!answer) {
    return NextResponse.json(
      { message: `Could not generate an answer right now (${lastError}). Please try again.` },
      { status: 502 }
    );
  }

  return NextResponse.json({
    answer,
    sources: allSources.map((s) => ({
      id: s.id,
      title: s.title,
      heading: s.heading,
      badge: s.badge,
      url: s.url,
      excerpt: s.excerpt,
    })),
  });
}
