import { afterEach, describe, expect, it, vi } from "vitest";
import { runAdvisorChat, sanitizeSuggestion, type AdvisorEvent } from "@/lib/advisor/chat/agent";
import { buildAdvisorContext } from "@/lib/advisor/chat/context";
import { baselineFromReport } from "@/lib/advisor/checkins";
import { addChatAction, rulesGrowthPlan } from "@/lib/advisor/plan";
import { rulesHealthReport } from "@/lib/advisor/report";
import { EXAMPLE_PROFILE } from "@/lib/client/advisorStore";

const report = rulesHealthReport(EXAMPLE_PROFILE, new Date("2026-10-01"));
const plan = rulesGrowthPlan(EXAMPLE_PROFILE, report);

/** Builds a fake streaming LLM response (SSE) for one turn. */
function sse(chunks: unknown[]): Response {
  const body = chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`).join("") + "data: [DONE]\n\n";
  return new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } });
}
const toolTurn = (name: string, args: unknown) =>
  sse([{ choices: [{ delta: { tool_calls: [{ index: 0, id: "c1", function: { name, arguments: JSON.stringify(args) } }] }, finish_reason: "tool_calls" }] }]);
const textTurn = (text: string) => sse([{ choices: [{ delta: { content: text }, finish_reason: "stop" }] }]);

async function collect(gen: AsyncGenerator<AdvisorEvent>) {
  const out: AdvisorEvent[] = [];
  for await (const e of gen) out.push(e);
  return out;
}
const config = { apiKey: "k", baseUrl: "https://llm.test/v1", model: "m" };

describe("advisor context", () => {
  it("includes profile, report, plan, check-ins and research ids", () => {
    const withExtras = {
      ...report,
      plan,
      research: {
        v: 1 as const, generatedAt: "2026-10-02T00:00:00Z", generatedBy: "ai" as const,
        competitors: [], localLandscape: null, trends: [], opportunities: [],
        bestPractices: [{ practice: "Loyalty cards", howToApply: "Stamp each order", citations: ["S1"] }],
        sources: [{ id: "S1", kind: "practice" as const, title: "Loyalty guide", url: "https://x.com", excerpt: "..." }],
      },
    };
    const brief = buildAdvisorContext(EXAMPLE_PROFILE, withExtras, [baselineFromReport(EXAMPLE_PROFILE, report)]);
    expect(brief).toContain(EXAMPLE_PROFILE.basics.businessName);
    expect(brief).toContain("## Health Report");
    expect(brief).toContain(plan.actions[0].title);
    expect(brief).toContain("## Monthly check-ins");
    expect(brief).toContain("[S1] Loyalty guide");
    expect(brief.length <= 14_100).toBe(true);
  });
});

describe("suggested actions", () => {
  it("validates suggestions and adds them to the plan once", () => {
    expect(sanitizeSuggestion({ phase: 45, title: "x", why: "y", steps: ["z"] })).toBeNull();
    const s = sanitizeSuggestion({ phase: 30, title: "Start a loyalty card", why: "Brings people back.", steps: ["Print cards"], effort: "huge" })!;
    expect(s.effort).toBe("medium");
    const next = addChatAction(plan, s, report, "Grow")!;
    expect(next.actions).toHaveLength(plan.actions.length + 1);
    expect(next.actions.find((a) => a.id === "chat-start-a-loyalty-card")?.reasons[0].ref).toBe("chat");
    expect(addChatAction(next, s, report, "Grow")).toBeNull();
    expect(addChatAction(undefined, s, report, "Grow")!.actions).toHaveLength(1);
  });
});

describe("advisor agent", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("searches the web, numbers results as W ids, then answers", async () => {
    const turns = [toolTurn("web_search", { query: "bakery prices Lahore" }), textTurn("Prices are rising [W1].")];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (String(url).includes("tavily")) return new Response(JSON.stringify({ results: [{ title: "Price news", url: "https://n.com", content: "Cake prices up." }] }));
      return turns.shift()!;
    }));
    const events = await collect(runAdvisorChat("brief", [{ role: "user", content: "Are prices going up?" }], config, { tavilyKey: "t", searchesUsed: 0 }));
    const search = events.find((e) => e.type === "search");
    expect(search && search.type === "search" ? search.sources[0].id : "").toBe("W1");
    expect(events.filter((e) => e.type === "text").map((e) => (e.type === "text" ? e.delta : "")).join("")).toContain("[W1]");
  });

  it("refuses to search when the budget is used up", async () => {
    const turns = [toolTurn("web_search", { query: "x" }), textTurn("From your data...")];
    const fetchMock = vi.fn(async () => turns.shift()!);
    vi.stubGlobal("fetch", fetchMock);
    const events = await collect(runAdvisorChat("brief", [{ role: "user", content: "q" }], config, { tavilyKey: "t", searchesUsed: 5 }));
    expect(events.some((e) => e.type === "search")).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2); // two LLM calls, no Tavily call
  });

  it("emits a validated plan suggestion", async () => {
    const turns = [
      toolTurn("suggest_plan_action", { phase: 30, title: "Start a loyalty card", why: "Brings customers back.", steps: ["Print cards"], effort: "low", cost: "low" }),
      textTurn("I've suggested a loyalty card."),
    ];
    vi.stubGlobal("fetch", vi.fn(async () => turns.shift()!));
    const events = await collect(runAdvisorChat("brief", [{ role: "user", content: "How to get repeat customers?" }], config, { searchesUsed: 0 }));
    const s = events.find((e) => e.type === "suggestion");
    expect(s && s.type === "suggestion" ? s.action.title : "").toBe("Start a loyalty card");
  });
});
