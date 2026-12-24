import "server-only";
import { createAdminClient } from "@/lib/supabase/server";

export interface KnowledgeSource {
  id: string;
  title: string;
  heading: string | null;
  badge: string;
  collection: string;
  url: string | null;
  excerpt: string;
  content: string;
}

const STOP_WORDS = new Set(
  "what how does do is are the a an of for in to and with from about can could should would my your our their this that these those why when where which who tell me explain give".split(" ")
);

function formatBadge(collection: string): string {
  switch (collection) {
    case "drhyman":
      return "Dr. Mark Hyman";
    case "books":
      return "LP Insight · Book";
    case "nutritionfacts":
      return "NutritionFacts";
    case "pcrm":
      return "Nutrition Research";
    case "videos":
      return "Video Lecture";
    case "course":
      return "CLP Course";
    default:
      return "Knowledge Base";
  }
}

function extractTerms(query: string): string[] {
  return [
    ...new Set(
      (query.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(
        (t) => t.length > 2 && !STOP_WORDS.has(t)
      )
    ),
  ].slice(0, 14);
}

/**
 * Searches the shared Turso Cloud FTS5 index (Dr. Mark Hyman + LP Insight).
 * Guarantees strong Dr. Hyman representation alongside other collections.
 */
export async function searchTursoKnowledge(query: string, limit = 8): Promise<KnowledgeSource[]> {
  const tursoUrl = (process.env.TURSO_DATABASE_URL || "").trim().replace(/^libsql:/, "https:");
  const tursoToken = (process.env.TURSO_AUTH_TOKEN || "").trim();
  if (!tursoUrl || !tursoToken) return [];

  const terms = extractTerms(query);
  if (terms.length === 0) return [];

  const matchExpr = terms.map((t) => `"${t}"`).join(" OR ");
  const origin = new URL(tursoUrl).origin;

  // Query both Dr. Hyman specifically AND the full multi-collection index in one pipeline
  const drHymanSql =
    "SELECT c.id, c.document_id, c.heading, c.content, d.title, d.source_url, d.collection, bm25(lp_search) AS rank " +
    "FROM lp_search " +
    "JOIN lp_chunks c ON c.id = lp_search.rowid " +
    "JOIN lp_documents d ON d.id = c.document_id AND d.version = c.document_version " +
    "WHERE lp_search MATCH ? AND d.collection = 'drhyman' " +
    "ORDER BY rank LIMIT 12";

  const allSql =
    "SELECT c.id, c.document_id, c.heading, c.content, d.title, d.source_url, d.collection, bm25(lp_search) AS rank " +
    "FROM lp_search " +
    "JOIN lp_chunks c ON c.id = lp_search.rowid " +
    "JOIN lp_documents d ON d.id = c.document_id AND d.version = c.document_version " +
    "WHERE lp_search MATCH ? " +
    "ORDER BY rank LIMIT 20";

  try {
    const res = await fetch(`${origin}/v2/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tursoToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        requests: [
          { type: "execute", stmt: { sql: drHymanSql, args: [{ type: "text", value: matchExpr }] } },
          { type: "execute", stmt: { sql: allSql, args: [{ type: "text", value: matchExpr }] } },
          { type: "close" },
        ],
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) return [];
    const body = await res.json();

    const parseResult = (resItem: any) => {
      if (resItem?.type !== "ok" || !resItem.response?.result) return [];
      const cols = resItem.response.result.cols.map((c: any) => c.name);
      return resItem.response.result.rows.map((row: any[]) =>
        Object.fromEntries(
          cols.map((colName: string, i: number) => [
            colName,
            row[i].type === "null" ? null : row[i].type === "integer" ? Number(row[i].value) : row[i].value,
          ])
        )
      );
    };

    const drRows = parseResult(body?.results?.[0]);
    const allRows = parseResult(body?.results?.[1]);

    const seenChunk = new Set<string>();
    const perDoc = new Map<string, number>();
    const selected: KnowledgeSource[] = [];

    const addRows = (rows: any[], cap: number) => {
      for (const r of rows) {
        if (selected.length >= cap) break;
        const chunkKey = String(r.id);
        if (seenChunk.has(chunkKey)) continue;
        const content = String(r.content || "").trim();
        if (content.length < 100) continue;
        const docKey = String(r.document_id || r.title);
        if ((perDoc.get(docKey) || 0) >= 2) continue;

        seenChunk.add(chunkKey);
        perDoc.set(docKey, (perDoc.get(docKey) || 0) + 1);
        selected.push({
          id: `turso-${r.id}`,
          title: String(r.title || "Untitled"),
          heading: r.heading ? String(r.heading) : null,
          badge: formatBadge(String(r.collection || "")),
          collection: String(r.collection || "kb"),
          url: r.source_url ? String(r.source_url) : null,
          excerpt: content.slice(0, 260),
          content: content.slice(0, 1100),
        });
      }
    };

    // Reserve up to half the slots for Dr. Hyman, fill the rest with top overall matches
    addRows(drRows, Math.ceil(limit / 2));
    addRows(allRows, limit);
    return selected;
  } catch {
    return [];
  }
}

/**
 * Searches published CLP course lesson titles and notes in Supabase so answers
 * also ground directly in the user's CLP courses.
 */
export async function searchCourseKnowledge(query: string, limit = 3): Promise<KnowledgeSource[]> {
  const terms = extractTerms(query).slice(0, 5);
  if (terms.length === 0) return [];

  try {
    const admin = await createAdminClient();
    const orFilter = terms
      .flatMap((t) => [`title.ilike.%${t}%`, `notes.ilike.%${t}%`])
      .join(",");

    const { data } = await admin
      .from("lessons")
      .select("id, title, slug, notes, modules!lessons_module_id_fkey(title, courses!modules_course_id_fkey(title, slug, published))")
      .or(orFilter)
      .limit(12);

    const results: KnowledgeSource[] = [];
    for (const row of data || []) {
      const mod = (row as any).modules;
      const course = mod?.courses;
      if (!course?.published) continue;
      const plainNotes = String(row.notes || "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (plainNotes.length < 40 && !terms.some((t) => row.title.toLowerCase().includes(t))) continue;

      results.push({
        id: `lesson-${row.id}`,
        title: `${course.title} — ${row.title}`,
        heading: mod?.title || null,
        badge: "CLP Course",
        collection: "course",
        url: `/learn/${course.slug}/${row.slug}`,
        excerpt: plainNotes.slice(0, 240) || `Lesson in ${course.title}`,
        content: plainNotes.slice(0, 1000) || `Course: ${course.title}\nModule: ${mod?.title}\nLesson: ${row.title}`,
      });
      if (results.length >= limit) break;
    }
    return results;
  } catch {
    return [];
  }
}
