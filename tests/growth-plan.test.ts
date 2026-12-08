import { describe, expect, it } from "vitest";
import { carryProgress, findingRefs, planProgress, rulesGrowthPlan, sanitizePlanActions } from "@/lib/advisor/plan";
import { rulesHealthReport } from "@/lib/advisor/report";
import { EXAMPLE_PROFILE } from "@/lib/client/advisorStore";

const report = rulesHealthReport(EXAMPLE_PROFILE, new Date("2026-12-08"));

describe("rule-based growth plan", () => {
  const plan = rulesGrowthPlan(EXAMPLE_PROFILE, report, new Date("2026-12-08"));

  it("builds a phased plan linked to the report", () => {
    expect(plan.actions.length).toBeGreaterThan(3);
    expect(plan.basedOn).toBe(report.generatedAt);
    expect(plan.actions.every((a) => [30, 60, 90].includes(a.phase))).toBe(true);
    expect(plan.actions.some((a) => a.phase === 30)).toBe(true);
    expect(plan.actions.every((a) => a.reasons.length > 0 && a.steps.length > 0)).toBe(true);
    const phases = plan.actions.map((a) => a.phase);
    expect(phases).toEqual([...phases].sort((a, b) => a - b));
  });

  it("only uses money figures from the report's leak estimates", () => {
    const amounts = new Set(report.leaks.map((l) => l.monthlyAmount));
    expect(report.leaks.length).toBeGreaterThan(0);
    const withMoney = plan.actions.filter((a) => a.impact);
    expect(withMoney.length).toBeGreaterThan(0);
    expect(withMoney.every((a) => amounts.has(a.impact!.monthlyAmount))).toBe(true);
  });

  it("fills the business name into templates", () => {
    const t = plan.actions.find((a) => a.template)?.template ?? "";
    expect(t).toContain(EXAMPLE_PROFILE.basics.businessName);
    expect(t.includes("{business}")).toBe(false);
  });
});

describe("AI plan validation", () => {
  it("drops actions that cite no real finding, bad phases or no steps, and strips invented numbers", () => {
    const refs = findingRefs(report);
    expect(refs.has("M1")).toBe(true);
    const actions = sanitizePlanActions(
      [
        { phase: 30, title: "Reply faster", why: "Slow replies lose buyers.", refs: ["L1", "M1"], effort: "low", cost: "low", steps: ["Set quick replies"] },
        { phase: 60, title: "Invented", why: "No link", refs: ["M99"], steps: ["x"] },
        { phase: 45, title: "Wrong phase", why: "x", refs: ["M1"], steps: ["x"] },
        { phase: 90, title: "No steps", why: "x", refs: ["M1"], steps: [] },
        { phase: 90, title: "Bold claim", why: "Grow.", refs: ["M1"], effort: "extreme", steps: ["Do it"], impactNote: "Adds 300% sales" },
      ],
      report,
    );
    expect(actions.map((a) => a.title)).toEqual(["Reply faster", "Bold claim"]);
    expect(actions[0].impact?.monthlyAmount).toBe(report.leaks[0].monthlyAmount);
    expect(actions[1].impact).toBeNull();
    expect(actions[1].impactNote).toBe("Not estimated in money.");
    expect(actions[1].effort).toBe("medium");
  });
});

describe("progress", () => {
  it("keeps ticks when the plan is rebuilt and counts per phase", () => {
    const first = rulesGrowthPlan(EXAMPLE_PROFILE, report);
    first.actions[0] = { ...first.actions[0], done: true, doneAt: "2026-12-10T00:00:00.000Z" };
    const rebuilt = carryProgress(rulesGrowthPlan(EXAMPLE_PROFILE, report), first);
    expect(rebuilt.actions[0].done).toBe(true);
    expect(rebuilt.actions[0].doneAt).toBe("2026-12-10T00:00:00.000Z");
    const p = planProgress(rebuilt);
    expect(p.done).toBe(1);
    expect(p.total).toBe(rebuilt.actions.length);
    expect(p.byPhase[30].done).toBe(1);
  });
});
