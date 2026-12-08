/**
 * Minimal Tavily client (https://docs.tavily.com). Search: 1 credit per
 * "basic" query. Extract: 1 credit per 5 successful URLs.
 */
const BASE = "https://api.tavily.com";

export type TavilyResult = {
  title: string;
  url: string;
  content: string;
  score?: number;
  published_date?: string | null;
};

export type SearchOptions = {
  maxResults?: number;
  timeRange?: "day" | "week" | "month" | "year";
  topic?: "general" | "news";
  country?: string;
};

async function post<T>(path: string, apiKey: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error(`Tavily ${path} failed (${res.status})`);
  return (await res.json()) as T;
}

export async function tavilySearch(apiKey: string, query: string, opts: SearchOptions = {}): Promise<TavilyResult[]> {
  const data = await post<{ results?: TavilyResult[] }>("/search", apiKey, {
    query,
    search_depth: "basic", // explicit, so the cost stays at 1 credit
    max_results: opts.maxResults ?? 5,
    topic: opts.topic ?? "general",
    time_range: opts.timeRange,
    country: opts.topic === "news" ? undefined : opts.country,
    include_answer: false,
    include_raw_content: false,
  });
  return (data.results ?? []).filter((r) => r && typeof r.url === "string" && typeof r.content === "string");
}

export async function tavilyExtract(apiKey: string, urls: string[]): Promise<Array<{ url: string; content: string }>> {
  if (!urls.length) return [];
  const data = await post<{ results?: Array<{ url: string; raw_content?: string | null }> }>("/extract", apiKey, {
    urls: urls.slice(0, 20),
    extract_depth: "basic",
    format: "text",
  });
  return (data.results ?? [])
    .filter((r) => r?.url && r.raw_content)
    .map((r) => ({ url: r.url, content: String(r.raw_content) }));
}
