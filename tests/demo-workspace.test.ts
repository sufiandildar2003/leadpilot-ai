import { describe, expect, it } from "vitest";
import { isCheckInDue, planVsResults } from "@/lib/advisor/checkins";
import { buildDemoWorkspace } from "@/lib/advisor/demo";
import { EXAMPLE_PROFILE } from "@/lib/client/advisorStore";

describe("demo workspace", () => {
  const now = new Date("2026-12-08T12:00:00Z");
  const demo = buildDemoWorkspace(EXAMPLE_PROFILE, now);

  it("is clearly marked as sample data and has no invented research", () => {
    expect(demo.report.sample).toBe(true);
    expect(demo.report.research).toBe(undefined);
  });

  it("has a baseline plus three months, a plan in progress and month reviews", () => {
    expect(demo.checkIns).toHaveLength(4);
    expect(demo.checkIns[0].baseline).toBe(true);
    expect(demo.checkIns.slice(1).every((c) => c.summary)).toBe(true);
    const done = demo.report.plan!.actions.filter((a) => a.done).length;
    expect(done).toBeGreaterThan(1);
    expect(done < demo.report.plan!.actions.length).toBe(true);
  });

  it("shows improvement and plan results without nagging for a check-in", () => {
    const first = demo.checkIns[0], last = demo.checkIns.at(-1)!;
    expect(last.metrics.revenue! > first.metrics.revenue!).toBe(true);
    expect(planVsResults(demo.checkIns, demo.report.plan).length).toBeGreaterThan(0);
    expect(isCheckInDue(demo.checkIns, now)).toBe(false);
  });
});
