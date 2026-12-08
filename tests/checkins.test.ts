import { describe, expect, it } from "vitest";
import {
  baselineFromReport,
  buildCheckIn,
  compareCheckIns,
  inputFromProfile,
  isCheckInDue,
  metricForAction,
  planVsResults,
  rulesMonthlySummary,
  upsertCheckIn,
} from "@/lib/advisor/checkins";
import { rulesGrowthPlan } from "@/lib/advisor/plan";
import { rulesHealthReport } from "@/lib/advisor/report";
import { EXAMPLE_PROFILE } from "@/lib/client/advisorStore";

const report = rulesHealthReport(EXAMPLE_PROFILE, new Date("2026-10-01T10:00:00Z"));
const baseline = baselineFromReport(EXAMPLE_PROFILE, report);
const input = (over: Partial<ReturnType<typeof inputFromProfile>>) => ({ ...inputFromProfile(EXAMPLE_PROFILE, "2026-11"), ...over });

describe("monthly check-ins", () => {
  it("uses the report as month 0", () => {
    expect(baseline.baseline).toBe(true);
    expect(baseline.month).toBe("2026-10");
    expect(baseline.overall).toBe(report.overall);
  });

  it("recalculates number-based areas but keeps the report's judged areas", () => {
    const better = buildCheckIn(EXAMPLE_PROFILE, input({ repeatRate: "45%", responseTimeHours: "1" }), report, new Date("2026-11-30"));
    expect(better.metrics.repeatRate).toBeCloseTo(0.45, 5);
    expect((better.areas.retention ?? 0) > (baseline.areas.retention ?? 0)).toBe(true);
    expect(better.areas.offer).toBe(baseline.areas.offer);
  });

  it("keeps one entry per month and a single baseline, in order", () => {
    const a = buildCheckIn(EXAMPLE_PROFILE, input({}), report, new Date("2026-11-30"));
    const b = buildCheckIn(EXAMPLE_PROFILE, input({ salesPerMonth: "99" }), report, new Date("2026-12-01"));
    const dec = buildCheckIn(EXAMPLE_PROFILE, input({ month: "2026-12" }), report, new Date("2026-12-30"));
    let h = upsertCheckIn([], dec);
    h = upsertCheckIn(h, baseline);
    h = upsertCheckIn(h, a);
    h = upsertCheckIn(h, b);
    expect(h.map((x) => x.month)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(h[1].metrics.sales).toBe(99);
  });

  it("asks for a check-in after 30 days", () => {
    expect(isCheckInDue([baseline], new Date("2026-10-20"))).toBe(false);
    expect(isCheckInDue([baseline], new Date("2026-11-02"))).toBe(true);
    expect(isCheckInDue([], new Date("2027-01-01"))).toBe(false);
  });

  it("reports meaningful changes in the right direction", () => {
    const curr = buildCheckIn(EXAMPLE_PROFILE, input({ responseTimeHours: "1", repeatRate: "10%" }), report);
    const changes = compareCheckIns(baseline, curr, "PKR");
    const reply = changes.find((c) => c.key === "replyHours");
    const repeat = changes.find((c) => c.key === "repeatRate");
    expect(reply?.good).toBe(true); // faster replies are better
    expect(repeat?.good).toBe(false);
    const s = rulesMonthlySummary(baseline, curr, "PKR");
    expect(s.improved.some((x) => x.startsWith("Reply time"))).toBe(true);
    expect(s.focus).toContain("repeat customers");
  });
});

describe("plan vs results", () => {
  it("lines up a finished action with the number it targets", () => {
    const plan = rulesGrowthPlan(EXAMPLE_PROFILE, report);
    const reply = plan.actions.find((a) => a.id === "fast-reply")!;
    expect(metricForAction(reply)).toBe("replyHours");
    const done = { ...plan, actions: plan.actions.map((a) => (a.id === reply.id ? { ...a, done: true, doneAt: "2026-10-15T00:00:00Z" } : a)) };
    const nov = buildCheckIn(EXAMPLE_PROFILE, input({ responseTimeHours: "1" }), report, new Date("2026-11-30"));
    const res = planVsResults([baseline, nov], done);
    const r = res.find((x) => x.actionId === "fast-reply")!;
    expect(r.after).toBe(1);
    expect(r.good).toBe(true);
    expect(planVsResults([baseline], done)).toHaveLength(0);
  });
});
