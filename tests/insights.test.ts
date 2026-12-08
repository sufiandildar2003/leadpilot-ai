import { describe, expect, it } from "vitest";
import { analyze } from "@/lib/insights/analyze";
import { toEvent } from "@/lib/insights/record";
import { rulesReport } from "@/lib/insights/report";
import { generateSampleEvents } from "@/lib/insights/sample";
import { MemoryStore } from "@/lib/insights/store";
import { keywords, redactPII } from "@/lib/insights/text";
import type { ConversationEvent } from "@/lib/insights/types";
import { getPreset } from "@/lib/tenant/presets";

const NOW = new Date("2026-12-08T12:00:00Z");
const DAY = 86_400_000;

function ev(daysAgo: number, question: string, answered = true, lead?: "hot"): ConversationEvent {
  return toEvent({ tenantId: "t", question, answered, lead, mode: "demo", now: NOW.getTime() - daysAgo * DAY });
}

describe("privacy", () => {
  it("redacts emails, phone numbers and self-introduced names", () => {
    const text = redactPII("My name is Sara Khan, email sara@clinic.com or call +92 300 1234567");
    expect(text).toBe("My name is [name], email [email] or call [phone]");
  });

  it("does not redact normal sentences", () => {
    expect(redactPII("I am looking for pricing")).toBe("I am looking for pricing");
  });

  it("never stores personal data in events", () => {
    const e = toEvent({ tenantId: "t", question: "book for ali@x.com", answered: true, mode: "live" });
    expect(e.question).not.toContain("ali@x.com");
    expect(e.v).toBe(1);
  });
});

describe("keywords", () => {
  it("keeps readable words and folds plurals", () => {
    expect(keywords("Do you have vegan menus for weddings?")).toEqual(["vegan", "menu", "wedding"]);
  });
});

describe("analyze", () => {
  const events: ConversationEvent[] = [
    // previous 7-day period: 1 telehealth question, 4 pricing questions
    ev(10, "telehealth billing?", false),
    ...[8, 9, 11, 12].map((d) => ev(d, "pricing for billing")),
    // current period: telehealth surges and is unanswered, pricing stays
    ...[1, 2, 2, 3, 4, 5].map((d) => ev(d, "Do you support telehealth visits?", false)),
    ...[1, 3, 5, 6].map((d) => ev(d, "pricing for billing")),
    ev(2, "book a free audit", true, "hot"),
  ];

  const insights = analyze(events, { tenantId: "t", days: 7, knowledgeUpdatedAt: "2026-01-01", now: NOW });

  it("counts totals for the current period and compares with the previous one", () => {
    expect(insights.totals.questions).toBe(11);
    expect(insights.totals.previousQuestions).toBe(5);
    expect(insights.totals.leads).toBe(1);
    expect(insights.totals.answerRate).toBeCloseTo(5 / 11, 2);
    expect(insights.daily).toHaveLength(7);
  });

  it("detects rising topics", () => {
    expect(insights.rising[0].term).toBe("telehealth");
    expect(insights.rising[0].previous).toBe(1);
    expect(insights.rising[0].current).toBe(6);
  });

  it("finds knowledge gaps and flags the ones that are also rising", () => {
    expect(insights.gaps[0]).toMatchObject({ topic: "telehealth", count: 6, rising: true });
  });

  it("warns when the knowledge base is stale", () => {
    expect(insights.freshness.stale).toBe(true);
    expect(insights.freshness.ageDays).toBeGreaterThan(300);
  });

  it("produces a useful rules-based report without any AI", () => {
    const report = rulesReport(getPreset("aurora-billing")!, insights);
    expect(report.generatedBy).toBe("rules");
    expect(report.actions[0]).toContain("Urgent");
    expect(report.actions.join(" ")).toContain("telehealth");
  });
});

describe("sample data", () => {
  it("is deterministic per day and shows a rising gap for demo businesses", () => {
    const a = generateSampleEvents("aurora-billing", NOW);
    const b = generateSampleEvents("aurora-billing", NOW);
    expect(a).toEqual(b);
    expect(a.every((e) => e.sample)).toBe(true);
    const insights = analyze(a, { tenantId: "aurora-billing", days: 30, knowledgeUpdatedAt: "2026-11-15", now: NOW });
    expect(insights.rising.map((r) => r.term)).toContain("telehealth");
    expect(insights.gaps.some((g) => g.rising)).toBe(true);
  });

  it("is empty for businesses without sample data", () => {
    expect(generateSampleEvents("custom-anything")).toHaveLength(0);
  });
});

describe("MemoryStore", () => {
  it("stores events per business", async () => {
    const store = new MemoryStore();
    await store.add({ ...ev(1, "hello"), tenantId: "a" });
    await store.add({ ...ev(1, "hello"), tenantId: "b" });
    expect(await store.list("a")).toHaveLength(1);
  });
});
