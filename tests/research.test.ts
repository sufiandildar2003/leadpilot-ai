import { afterEach, describe, expect, it, vi } from "vitest";
import { canonicalUrl, collectSources, runResearch, sanitizeSynthesis, validCitations } from "@/lib/advisor/research";
import { buildResearchPlan, normaliseUrl } from "@/lib/advisor/research/plan";
import { emptyProfile } from "@/lib/advisor/types";

function profile() {
  const p = emptyProfile();
  p.basics.industry = "home bakery";
  p.basics.location = "Lahore, Pakistan";
  p.competitors = [
    { name: "Sweet Tooth", url: "", betterAt: "" },
    { name: "Crust Co", url: "crustco.pk", betterAt: "" },
  ];
  p.numbers.monthlyRevenue = "900000"; // must never appear in a search query
  return p;
}

describe("research plan", () => {
  it("covers all four areas, uses the city and year, and never sends the owner's numbers", () => {
    const plan = buildResearchPlan(profile(), new Date("2026-12-08"));
    const kinds = new Set(plan.searches.map((s) => s.kind));
    expect([...kinds].sort()).toEqual(["competitor", "local", "practice", "trend"]);
    expect(plan.searches.some((s) => s.query.includes("Lahore"))).toBe(true);
    expect(plan.searches.some((s) => s.query.includes("2026"))).toBe(true);
    expect(plan.searches.every((s) => !s.query.includes("900000"))).toBe(true);
    expect(plan.searches.length <= 8).toBe(true);
    expect(plan.country).toBe("pakistan");
  });

  it("reads listed competitor websites and searches the ones without a URL", () => {
    const plan = buildResearchPlan(profile());
    expect(plan.extractUrls).toEqual(["https://crustco.pk/"]);
    expect(plan.searches.some((s) => s.kind === "competitor" && s.query.startsWith("Sweet Tooth"))).toBe(true);
  });

  it("rejects unsafe or invalid URLs", () => {
    expect(normaliseUrl("javascript:alert(1)")).toBeNull();
    expect(normaliseUrl("http://localhost:3000")).toBeNull();
    expect(normaliseUrl("192.168.0.1/admin")).toBeNull();
    expect(normaliseUrl("not a url")).toBeNull();
    expect(normaliseUrl("www.example.com/shop")).toBe("https://www.example.com/shop");
  });
});

describe("sources", () => {
  it("dedupes the same page and numbers sources", () => {
    const body = "A long enough piece of page text about bakeries in Lahore and their delivery options.";
    const sources = collectSources([
      { kind: "local", title: "A", url: "https://www.site.com/page/?utm_source=x", content: body },
      { kind: "trend", title: "A again", url: "http://site.com/page", content: body },
      { kind: "trend", title: "Short", url: "https://b.com", content: "too short" },
      { kind: "practice", title: "C", url: "https://c.com", content: body },
    ]);
    expect(sources.map((s) => s.id)).toEqual(["S1", "S2"]);
    expect(sources[1].url).toBe("https://c.com");
    expect(canonicalUrl("https://WWW.Site.com/a/")).toBe("site.com/a");
  });

  it("drops AI claims that cite no real source", () => {
    const ids = new Set(["S1", "S2"]);
    expect(validCitations(["s1", "S9"], ids)).toEqual(["S1"]);
    expect(validCitations(["S9"], ids)).toBeNull();
    expect(validCitations("S1", ids)).toBeNull();

    const sources = collectSources([
      { kind: "trend", title: "T", url: "https://t.com", content: "Trend source text that is long enough to keep around." },
    ]);
    const r = sanitizeSynthesis(
      {
        trends: [
          { trend: "Real", whyItMatters: "Because", citations: ["S1"] },
          { trend: "Made up", whyItMatters: "No source", citations: ["S7"] },
        ],
        competitors: [{ name: "X", whatTheyDo: "y", doBetter: "z", url: "javascript:1", citations: ["S1"] }],
        localLandscape: { text: "Busy market", citations: [] },
      },
      sources,
    );
    expect(r.trends).toHaveLength(1);
    expect(r.trends[0].trend).toBe("Real");
    expect(r.competitors[0].url).toBe(undefined);
    expect(r.localLandscape).toBeNull();
  });
});

describe("runResearch", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("explains what is missing when there is no Tavily key", async () => {
    await expect(runResearch(profile(), undefined, null)).rejects.toThrow("TAVILY_API_KEY");
  });

  it("returns a sources-only report when no LLM key is set", async () => {
        const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const path = new URL(url).pathname;
      const json =
        path === "/extract"
          ? { results: [{ url: "https://crustco.pk/", raw_content: "Crust Co sells sourdough with same-day delivery across Lahore." }] }
          : { results: [{ title: "Bakery trends", url: `https://news.com/${Math.random()}`, content: "Customers order cakes online more often each year, mostly via WhatsApp." }] };
      return new Response(JSON.stringify(json), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const r = await runResearch(profile(), "tvly-test", null);
    expect(r.generatedBy).toBe("sources");
    expect(r.sources[0].kind).toBe("competitor");
    expect(r.sources.length).toBeGreaterThan(5);
    const searchBodies = fetchMock.mock.calls
      .filter(([u]) => String(u).endsWith("/search"))
            .map(([, init]) => JSON.parse(String(init?.body)));
    expect(searchBodies.every((b) => b.search_depth === "basic")).toBe(true);
  });
});
