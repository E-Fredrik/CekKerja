import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { aiProvider } from "../ai/generate.ts";
import { citedText, type CitedText, type LawText } from "./corpus.ts";

export const EMBED_CHUNK = 90;
export const EMBED_PAUSE_MS = 62_000;
export const MIN_SIMILARITY = 0.75;
export const MAX_RELATED = 10;
export const LAW_SEARCH = {
  gemini: { column: "embedding", rpc: "match_law_articles", minSimilarity: MIN_SIMILARITY },
  nim: { column: "embedding_nim", rpc: "match_law_articles_nim", minSimilarity: 0.36 },
} as const;

export const lawSearch = () => LAW_SEARCH[aiProvider() === "nim" ? "nim" : "gemini"];

export type Embed = (texts: string[]) => Promise<number[][]>;

const Matches = z.array(z.object({ law: z.string(), article: z.string(), similarity: z.number() }));

export const articleRows = (laws: LawText[]) =>
  laws.flatMap((law) =>
    Object.entries(law.articles).map(([article, body]) => ({
      id: `${law.id}:${article}`,
      law: law.id,
      article,
      body,
      input: `${law.title} Pasal ${article}\n${body}`,
    })),
  );

type Column = (typeof LAW_SEARCH)[keyof typeof LAW_SEARCH]["column"];

export function ingestBatches(rows: ReturnType<typeof articleRows>, stored: { id: string; body: string }[], missing: string[], column: Column) {
  const bodies = new Map(stored.map((row) => [row.id, row.body]));
  const lacking = new Set(missing);
  const other = column === "embedding" ? "embedding_nim" : "embedding";
  return [
    { rows: rows.filter((row) => bodies.get(row.id) !== row.body), stale: { [other]: null } },
    { rows: rows.filter((row) => bodies.get(row.id) === row.body && lacking.has(row.id)), stale: {} },
  ];
}

async function closest(db: SupabaseClient, vector: number[]): Promise<CitedText | null> {
  const { rpc, minSimilarity } = lawSearch();
  const { data, error } = await db.rpc(rpc, { query_embedding: JSON.stringify(vector), match_count: 1 });
  if (error) throw new Error(error.message);
  const best = Matches.parse(data)[0];
  return best && best.similarity >= minSimilarity ? citedText({ law: best.law, article: best.article }) : null;
}

export async function relatedArticles(texts: string[], db: SupabaseClient | null, embed: Embed): Promise<(CitedText | null)[]> {
  const none = texts.map(() => null);
  const asked = texts.slice(0, MAX_RELATED);
  if (!db || asked.length === 0) return none;
  try {
    const vectors = await embed(asked);
    const found = await Promise.all(vectors.map((vector) => closest(db, vector)));
    return texts.map((_, i) => found[i] ?? null);
  } catch (e) {
    console.warn("Law retrieval skipped:", e instanceof Error ? e.message : "unknown error");
    return none;
  }
}
