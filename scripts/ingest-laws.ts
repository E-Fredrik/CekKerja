import { aiProvider, embedTexts } from "../src/lib/ai/generate.ts";
import { adminSupabase } from "../src/lib/db/admin.ts";
import { LAWS } from "../src/lib/legal/corpus.ts";
import { articleRows, EMBED_CHUNK, EMBED_PAUSE_MS, ingestBatches, lawSearch } from "../src/lib/legal/retrieve.ts";

const db = adminSupabase();
if (!db) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env first.");

const { column } = lawSearch();
const rows = articleRows(Object.values(LAWS));
const [stored, missing] = await Promise.all([
  db.from("law_articles").select("id, body"),
  db.from("law_articles").select("id").is(column, null),
]);
if (stored.error || missing.error) throw new Error((stored.error ?? missing.error)?.message);
const batches = ingestBatches(rows, stored.data, missing.data.map((row) => row.id), column);
const total = batches.reduce((sum, batch) => sum + batch.rows.length, 0);
console.log(`${aiProvider()}: ${rows.length} articles, ${total} to embed`);

let saved = 0;
for (const batch of batches) {
  for (let i = 0; i < batch.rows.length; i += EMBED_CHUNK) {
    if (saved > 0) await new Promise((resolve) => setTimeout(resolve, EMBED_PAUSE_MS));
    const chunk = batch.rows.slice(i, i + EMBED_CHUNK);
    const vectors = await embedTexts(chunk.map((row) => row.input), "RETRIEVAL_DOCUMENT");
    const { error } = await db
      .from("law_articles")
      .upsert(chunk.map((row, j) => ({ id: row.id, law: row.law, article: row.article, body: row.body, ...batch.stale, [column]: JSON.stringify(vectors[j]) })));
    if (error) throw new Error(error.message);
    saved += chunk.length;
    console.log(`saved ${saved} of ${total}`);
  }
}
