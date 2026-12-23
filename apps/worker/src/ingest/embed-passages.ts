/**
 * What: adds an embedding (768 numbers from nomic-embed-text in Ollama) to
 *   every passage, 32 passages per request. Search compares the question's
 *   embedding with these to find passages that MEAN the same thing even
 *   with other words ("diesel used" ~ "fuel consumed").
 * Called by: ingest-file.ts.
 * Calls: embed (packages/shared/src/ollama.ts), as 'document'.
 */
import { embed } from '@esg/shared';
import type { PassageRow } from './make-passages.js';

const EMBED_BATCH = 32;

export async function embedPassages(rows: PassageRow[]) {
  for (let i = 0; i < rows.length; i += EMBED_BATCH) {
    const batch = rows.slice(i, i + EMBED_BATCH);
    const vectors = await embed(
      batch.map((r) => r.text),
      'document',
    );
    batch.forEach((r, j) => {
      r.embedding = vectors[j];
    });
  }
}
