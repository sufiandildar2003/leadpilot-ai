import type { Tenant } from "../tenant/types";
import { BM25Index, type SearchResult } from "./bm25";
import { chunkDocs } from "./chunk";

/** One search index per business, built lazily and cached (bounded). */
const cache = new Map<string, BM25Index>();
const MAX_CACHED = 100;

export function getIndex(tenant: Tenant): BM25Index {
  let index = cache.get(tenant.id);
  if (!index) {
    index = new BM25Index(chunkDocs(tenant.docs));
    if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value as string);
    cache.set(tenant.id, index);
  }
  return index;
}

/** Retrieves the most relevant knowledge sections of a business for a question. */
export function retrieve(tenant: Tenant, query: string, k = 3): SearchResult[] {
  return getIndex(tenant).search(query, k);
}

export type { SearchResult };
