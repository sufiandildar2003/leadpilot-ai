import type { Chunk } from "./chunk";

const STOPWORDS = new Set(
  "a an and are as at be but by can do does for from has have how i if in into is it its me my of on or our so than that the their them then there these they this to too us was we what when where which who why will with you your".split(
    " ",
  ),
);

/** Lowercases, strips punctuation, drops stopwords and applies a light plural/verb stem. */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9%$\s-]/g, " ")
    .split(/[\s-]+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t))
    .map(stem);
}

function stem(token: string): string {
  if (token.length > 5 && token.endsWith("ing")) return token.slice(0, -3);
  if (token.length > 4 && token.endsWith("ies")) return token.slice(0, -3) + "y";
  if (token.length > 4 && token.endsWith("ed")) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss")) return token.slice(0, -1);
  return token;
}

export type SearchResult = Chunk & { score: number };

/**
 * Okapi BM25 over the knowledge-base chunks. Small, dependency-free and fast
 * enough for a few hundred chunks; swap in embeddings + a vector DB for larger corpora.
 */
export class BM25Index {
  private readonly k1 = 1.4;
  private readonly b = 0.75;
  private readonly docTokens: string[][];
  private readonly avgLen: number;
  private readonly df = new Map<string, number>();

  constructor(private readonly chunks: Chunk[]) {
    this.docTokens = chunks.map((c) => tokenize(`${c.title} ${c.text}`));
    const total = this.docTokens.reduce((sum, t) => sum + t.length, 0);
    this.avgLen = chunks.length ? total / chunks.length : 0;
    for (const tokens of this.docTokens) {
      for (const term of new Set(tokens)) this.df.set(term, (this.df.get(term) ?? 0) + 1);
    }
  }

  private idf(term: string): number {
    const n = this.chunks.length;
    const df = this.df.get(term) ?? 0;
    return Math.log(1 + (n - df + 0.5) / (df + 0.5));
  }

  search(query: string, k = 3, minScore = 0.5): SearchResult[] {
    const terms = [...new Set(tokenize(query))];
    if (!terms.length) return [];

    const scored = this.chunks.map((chunk, i) => {
      const tokens = this.docTokens[i];
      const len = tokens.length;
      let score = 0;
      for (const term of terms) {
        let tf = 0;
        for (const t of tokens) if (t === term) tf++;
        if (!tf) continue;
        const norm = tf + this.k1 * (1 - this.b + (this.b * len) / (this.avgLen || 1));
        score += this.idf(term) * ((tf * (this.k1 + 1)) / norm);
      }
      return { ...chunk, score };
    });

    return scored
      .filter((r) => r.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }
}
