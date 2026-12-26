import { getActor, isStaff } from "@/lib/auth";
import { encodeChoices, type QuestionType } from "@/lib/questionTypes";
import { NextResponse } from "next/server";
import { inflateRawSync } from "node:zlib";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GEMINI_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash"];
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

/**
 * Pure-Node DOCX text extractor: locates `word/document.xml` in the ZIP
 * central directory, decompresses it with zlib, and converts XML paragraphs to text.
 */
function extractDocxText(buf: Buffer): string {
  // Find End of Central Directory (PK\x05\x06)
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1) throw new Error("Invalid Word (.docx) archive.");

  const cdOffset = buf.readUInt32LE(eocd + 16);
  const cdEntries = buf.readUInt16LE(eocd + 10);
  let pos = cdOffset;

  for (let i = 0; i < cdEntries; i++) {
    if (pos + 46 > buf.length || buf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localHeaderOffset = buf.readUInt32LE(pos + 42);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
    pos += 46 + nameLen + extraLen + commentLen;

    if (name === "word/document.xml") {
      const lhNameLen = buf.readUInt16LE(localHeaderOffset + 26);
      const lhExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      const rawData = buf.subarray(dataStart, dataStart + compSize);
      const xml = (method === 8 ? inflateRawSync(rawData) : rawData).toString("utf8");
      return xml
        .replace(/<\/w:p>/g, "\n")
        .replace(/<w:br[^>]*\/>/g, "\n")
        .replace(/<w:tab[^>]*\/>/g, " ")
        .replace(/<[^>]+>/g, "")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    }
  }
  throw new Error("Could not find document text inside this .docx file.");
}

export async function POST(request: Request) {
  const actor = await getActor();
  if (!actor) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  if (!isStaff(actor)) return NextResponse.json({ message: "Forbidden" }, { status: 403 });

  const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!geminiKey) {
    return NextResponse.json(
      { message: "AI Quiz Extractor requires GEMINI_API_KEY to be configured." },
      { status: 501 }
    );
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  const rawText = String(formData.get("text") || "").trim();

  if (!file && !rawText) {
    return NextResponse.json({ message: "Upload a PDF, Word (.docx), or TXT file, or paste quiz text." }, { status: 400 });
  }

  const parts: any[] = [];

  if (file) {
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ message: "File is larger than 15 MB." }, { status: 400 });
    }
    const name = file.name.toLowerCase();
    const buf = Buffer.from(await file.arrayBuffer());

    if (name.endsWith(".pdf") || file.type === "application/pdf") {
      parts.push({
        inlineData: {
          mimeType: "application/pdf",
          data: buf.toString("base64"),
        },
      });
    } else if (name.endsWith(".docx") || file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
      try {
        const docText = extractDocxText(buf);
        if (!docText) return NextResponse.json({ message: "The Word document appears to be empty." }, { status: 400 });
        parts.push({ text: `QUIZ DOCUMENT TEXT (${file.name}):\n\n${docText.slice(0, 60000)}` });
      } catch (e: any) {
        return NextResponse.json({ message: e?.message || "Could not read .docx file." }, { status: 400 });
      }
    } else if (name.endsWith(".txt") || name.endsWith(".md") || name.endsWith(".csv") || file.type.startsWith("text/")) {
      const txt = buf.toString("utf8").trim();
      if (!txt) return NextResponse.json({ message: "The text file is empty." }, { status: 400 });
      parts.push({ text: `QUIZ TEXT (${file.name}):\n\n${txt.slice(0, 60000)}` });
    } else {
      return NextResponse.json(
        { message: "Please upload a PDF (.pdf), Word (.docx), or Text (.txt / .md) file." },
        { status: 400 }
      );
    }
  } else {
    parts.push({ text: `QUIZ TEXT:\n\n${rawText.slice(0, 60000)}` });
  }

  const prompt = `Extract every quiz question from the provided content into a strict JSON object:
{
  "questions": [
    {
      "question": "Clear question text without leading Q1./1. numbering",
      "question_type": "multiple_choice" | "checkboxes" | "short_answer",
      "options": ["Option text 1", "Option text 2", ...],
      "correct_answers": ["Exact matching option text(s) or short answer string"]
    }
  ]
}

Rules:
- Use "multiple_choice" when there is ONE correct option (including True/False). Strip leading "A)", "B)", "1." prefixes from option strings.
- Use "checkboxes" when there are MULTIPLE correct options (e.g. "Select all that apply", "Answer: A, C").
- Use "short_answer" when the learner must type a written answer (set "options": [] and "correct_answers": ["expected answer"]).
- Every item in "correct_answers" for "multiple_choice" or "checkboxes" MUST EXACTLY match one of the strings in "options".
- If an answer key is at the bottom of the document (e.g., "Answer Key: 1-B, 2-A,C"), map every answer back to its exact question and option text.
- Do not invent questions that aren't in the document. Return ONLY valid JSON.`;

  parts.push({ text: prompt });

  let rawJson = "";
  let lastError = "";
  for (const model of GEMINI_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: "application/json",
            },
          }),
          signal: AbortSignal.timeout(45000),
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
        rawJson = text;
        break;
      }
    } catch (e: any) {
      lastError = e?.message || "request failed";
    }
  }

  if (!rawJson) {
    return NextResponse.json({ message: `AI extraction failed (${lastError}). Please try again.` }, { status: 502 });
  }

  let parsed: any;
  try {
    const cleaned = rawJson.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
    parsed = JSON.parse(cleaned);
  } catch {
    return NextResponse.json({ message: "Could not parse AI response as JSON. Please try again." }, { status: 502 });
  }

  const rawQuestions = Array.isArray(parsed?.questions) ? parsed.questions : [];
  const normalized = rawQuestions
    .map((q: any) => {
      const question = String(q?.question || "").trim();
      if (!question) return null;
      const rawType = String(q?.question_type || "multiple_choice");
      let type: QuestionType =
        rawType === "checkboxes" || rawType === "short_answer" ? rawType : "multiple_choice";

      const options: string[] = Array.isArray(q?.options)
        ? q.options.map((o: any) => String(o || "").trim()).filter(Boolean)
        : [];
      const answers: string[] = Array.isArray(q?.correct_answers)
        ? q.correct_answers.map((a: any) => String(a || "").trim()).filter(Boolean)
        : q?.correct_answer
          ? [String(q.correct_answer).trim()]
          : [];

      if (type !== "short_answer" && options.length < 2) {
        type = "short_answer";
      }

      if (type === "short_answer") {
        return {
          question,
          question_type: "short_answer" as QuestionType,
          options: [] as string[],
          correct_answer: answers[0] || "",
        };
      }

      // Match answers against options (case-insensitive fallback)
      const matched = answers
        .map((a) => options.find((o) => o === a) || options.find((o) => o.toLowerCase() === a.toLowerCase()) || null)
        .filter((x): x is string => Boolean(x));

      if (type === "checkboxes") {
        return {
          question,
          question_type: "checkboxes" as QuestionType,
          options,
          correct_answer: encodeChoices(matched.length > 0 ? matched : [options[0]]),
        };
      }

      return {
        question,
        question_type: "multiple_choice" as QuestionType,
        options,
        correct_answer: matched[0] || options[0],
      };
    })
    .filter(Boolean);

  return NextResponse.json({ questions: normalized });
}
