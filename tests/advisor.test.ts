import { describe, expect, it } from "vitest";
import { isReadyForAnalysis, ruleFollowUps, sectionCompletion } from "@/lib/advisor/completeness";
import { SECTIONS, emptyProfile } from "@/lib/advisor/types";
import { EXAMPLE_PROFILE } from "@/lib/client/advisorStore";

describe("profile completeness", () => {
  it("starts empty", () => {
    const p = emptyProfile();
    expect(SECTIONS.every((s) => sectionCompletion(p, s.id) === 0 || s.id === "numbers")).toBe(true);
    expect(isReadyForAnalysis(p)).toBe(false);
  });

  it("marks the example business as ready and mostly complete", () => {
    expect(isReadyForAnalysis(EXAMPLE_PROFILE)).toBe(true);
    const overall = SECTIONS.reduce((sum, s) => sum + sectionCompletion(EXAMPLE_PROFILE, s.id), 0) / SECTIONS.length;
    expect(overall).toBeGreaterThan(0.9);
  });

  it("measures workflow completion by described steps", () => {
    const p = emptyProfile();
    p.workflow.steps[0].howItWorks = "Instagram posts";
    expect(sectionCompletion(p, "workflow")).toBeCloseTo(0.2, 2);
  });
});

describe("rule-based follow-up questions", () => {
  it("asks for the key numbers first when they are missing", () => {
    const questions = ruleFollowUps(emptyProfile());
    expect(questions).toHaveLength(4);
    expect(questions[0]).toContain("enquiries");
  });

  it("challenges a low conversion rate with a specific question", () => {
    const p = emptyProfile();
    p.numbers.leadsPerMonth = "200";
    p.numbers.salesPerMonth = "10";
    expect(ruleFollowUps(p)[0]).toContain("5% of enquiries buy");
  });

  it("asks about vague workflow steps by name", () => {
    const questions = ruleFollowUps(EXAMPLE_PROFILE);
    expect(questions.some((q) => q.includes('"Follow-up"'))).toBe(true);
  });

  it("never asks more than the limit", () => {
    expect(ruleFollowUps(emptyProfile(), 2)).toHaveLength(2);
  });
});
