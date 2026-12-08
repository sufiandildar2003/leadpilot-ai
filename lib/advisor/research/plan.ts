import type { BusinessProfile } from "../types";

export type ResearchKind = "competitor" | "local" | "trend" | "practice";

export type PlannedSearch = {
  kind: ResearchKind;
  query: string;
  timeRange?: "month" | "year";
  maxResults: number;
};

export type ResearchPlan = {
  searches: PlannedSearch[];
  /** Competitor websites the owner listed, read directly. */
  extractUrls: string[];
  /** Tavily country filter, when the location names a supported country. */
  country?: string;
};

const COUNTRIES = [
  "pakistan", "india", "bangladesh", "united arab emirates", "saudi arabia", "united kingdom", "united states",
  "canada", "australia", "spain", "germany", "france", "italy", "turkey", "malaysia", "qatar",
];

/** Turns "instagram.com/x", "www.site.pk" or "https://site.com" into a safe https URL, or null. */
export function normaliseUrl(input: string): string | null {
  const raw = input.trim().split(/\s/)[0];
  if (!raw || raw.length > 300) return null;
  const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withProto);
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes(".")) return null;
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Builds a small, focused set of web searches from the profile. Only the
 * industry, city and competitor names are searched, never the owner's numbers.
 * Capped so one report costs at most ~8 Tavily credits.
 */
export function buildResearchPlan(p: BusinessProfile, now: Date = new Date()): ResearchPlan {
  const industry = p.basics.industry.trim() || p.offer.bestSeller.trim() || "small business";
  const location = p.basics.location.trim();
  const city = location.split(",")[0]?.trim() ?? "";
  const year = now.getFullYear();
  const country = COUNTRIES.find((c) => location.toLowerCase().includes(c));

  const searches: PlannedSearch[] = [];
  const extractUrls: string[] = [];

  for (const c of p.competitors.filter((c) => c.name.trim() || c.url.trim()).slice(0, 4)) {
    const url = normaliseUrl(c.url);
    if (url) extractUrls.push(url);
    else if (c.name.trim()) searches.push({ kind: "competitor", query: `${c.name.trim()} ${city} ${industry}`.trim(), maxResults: 3 });
  }

  if (city) {
    searches.push({ kind: "local", query: `best ${industry} in ${city}`, maxResults: 6 });
    searches.push({ kind: "local", query: `${industry} ${city} prices online ordering reviews`, maxResults: 5 });
  } else {
    searches.push({ kind: "local", query: `top ${industry} businesses ${year}`, maxResults: 6 });
  }

  searches.push({ kind: "trend", query: `${industry} industry trends ${year}`, timeRange: "year", maxResults: 5 });
  searches.push({
    kind: "trend",
    query: `${industry} customer behaviour changes ${country ?? ""} ${year}`.replace(/\s+/g, " ").trim(),
    timeRange: "year",
    maxResults: 4,
  });
  searches.push({ kind: "practice", query: `how successful ${industry} businesses get more customers`, maxResults: 4 });
  searches.push({ kind: "practice", query: `${industry} customer retention and repeat sales ideas`, maxResults: 4 });

  return { searches: searches.slice(0, 8), extractUrls: extractUrls.slice(0, 4), country };
}
