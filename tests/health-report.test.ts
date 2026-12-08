import { describe, expect, it } from "vitest";
import { estimateLeaks, findBottleneck } from "@/lib/advisor/leaks";
import { computeMetrics, parseAmount, parsePercent, sumAmounts } from "@/lib/advisor/metrics";
import { rulesHealthReport } from "@/lib/advisor/report";
import { overallScore, ruleScores } from "@/lib/advisor/scoring";
import { emptyProfile } from "@/lib/advisor/types";
import { EXAMPLE_PROFILE } from "@/lib/client/advisorStore";

describe("parsing owner-written numbers", () => {
  it("understands k, lac/lakh, million and commas", () => {
    expect(parseAmount("Rs 6,500")).toBe(6500);
    expect(parseAmount("15k")).toBe(15000);
    expect(parseAmount("2 lac")).toBe(200000);
    expect(parseAmount("1.5 lakh")).toBe(150000);
    expect(parseAmount("1.2m")).toBe(1200000);
    expect(parseAmount("not sure")).toBeNull();
  });

  it("sums cost lists", () => {
    expect(sumAmounts("Ingredients 110k, staff 80k, packaging 20k, ads 15k")).toBe(225000);
    expect(sumAmounts("rent 50,000 and salaries 1.2 lac")).toBe(170000);
  });

  it("reads percentages", () => {
    expect(parsePercent("30%")).toBeCloseTo(0.3, 5);
    expect(parsePercent("0.25")).toBeCloseTo(0.25, 5);
    expect(parsePercent("about 40")).toBeCloseTo(0.4, 5);
  });
});

describe("metrics for the example bakery", () => {
  const m = computeMetrics(EXAMPLE_PROFILE);

  it("calculates conversion, margin and marketing cost", () => {
    expect(m.conversionRate).toBeCloseTo(0.25, 5);
    expect(m.costs).toBe(225000);
    expect(m.margin).toBeCloseTo((290000 - 225000) / 290000, 5);
    expect(m.marketingSpend).toBe(15000);
    expect(m.hasFollowUpStep).toBe(false);
    expect(m.missing).toHaveLength(0);
  });
});

describe("hybrid scoring (rules part)", () => {
  const areas = ruleScores(EXAMPLE_PROFILE, computeMetrics(EXAMPLE_PROFILE));
  const get = (id: string) => areas.find((a) => a.id === id)!;

  it("calculates sales from conversion and reply time", () => {
    // 25% conversion -> 70, 6 hour replies -> -10
    expect(get("sales").score).toBe(60);
    expect(get("sales").source).toBe("calculated");
  });

  it("penalises missing follow-up in retention", () => {
    // 30% repeat -> 65, no follow-up -> -15
    expect(get("retention").score).toBe(50);
  });

  it("scores finances from margin", () => {
    expect(get("finances").score).toBe(65);
  });

  it("flags paid marketing with unknown results", () => {
    expect(get("marketing").signals.some((s) => !s.positive && s.text.includes("without knowing"))).toBe(true);
  });

  it("does not score numeric areas without numbers", () => {
    const empty = ruleScores(emptyProfile(), computeMetrics(emptyProfile()));
    expect(empty.find((a) => a.id === "sales")!.score).toBeNull();
    expect(overallScore(empty)).not.toBeNull(); // offer/marketing/operations baselines still exist
  });
});

describe("bottleneck and money left on the table", () => {
  const m = computeMetrics(EXAMPLE_PROFILE);

  it("highlights slow replies at the enquiry step", () => {
    const b = findBottleneck(EXAMPLE_PROFILE, m)!;
    expect(EXAMPLE_PROFILE.workflow.steps[b.stepIndex].name).toBe("Enquiry");
    expect(b.reason).toContain("6 hours");
  });

  it("estimates leaks with stated assumptions", () => {
    const leaks = estimateLeaks(m);
    // 180 enquiries x 5 points x 6,500 = 58,500
    expect(leaks[0]).toMatchObject({ title: "Turn more enquiries into customers", monthlyAmount: 58500 });
    // 45 customers x 10 points x 6,500 = 29,250
    expect(leaks[1].monthlyAmount).toBe(29250);
    expect(leaks.every((l) => l.assumptions.length >= 2)).toBe(true);
  });
});

describe("rules-based health report", () => {
  it("builds a complete report without AI", () => {
    const r = rulesHealthReport(EXAMPLE_PROFILE, new Date("2026-12-08T10:00:00Z"));
    expect(r.generatedBy).toBe("rules");
    expect(r.areas).toHaveLength(6);
    expect(r.overall).toBeGreaterThan(30);
    expect(r.mistakes.length).toBeGreaterThan(2);
    expect(r.mistakes.every((m) => m.fix.length > 20)).toBe(true);
    expect(r.strengths.length).toBeGreaterThan(0);
    expect(r.summary).toContain("58,500");
  });
});
