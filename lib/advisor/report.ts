import { completeChat, type LLMConfig } from "../llm/openai";
import { findBottleneck, estimateLeaks, type Bottleneck, type Leak } from "./leaks";
import { computeMetrics, type Metrics } from "./metrics";
import { overallScore, ruleScores, type AreaId, type AreaScore } from "./scoring";
import type { GrowthPlan } from "./plan";
import type { MarketResearch } from "./research";
import type { BusinessProfile } from "./types";

export type Finding = { title: string; evidence: string };
export type Mistake = Finding & { impact: "high" | "medium" | "low"; fix: string };

export type HealthReport = {
  v: 1;
  generatedAt: string;
  generatedBy: "ai" | "rules";
  businessName: string;
  summary: string;
  overall: number | null;
  areas: AreaScore[];
  strengths: Finding[];
  mistakes: Mistake[];
  workflow: { steps: string[]; bottleneck: Bottleneck };
  leaks: Leak[];
  currency: string;
  metrics: Metrics;
  /** Added later by "Run market research"; kept when the report is regenerated. */
  research?: MarketResearch;
  /** 30/60/90-day plan with the owner's ticks; kept when the report is regenerated. */
  plan?: GrowthPlan;
  /** True for the built-in demo workspace (fictional business). */
  sample?: boolean;
};

/** Report without AI: everything derived from formulas and rules. */
export function rulesHealthReport(profile: BusinessProfile, now: Date = new Date()): HealthReport {
  const metrics = computeMetrics(profile);
  const areas = ruleScores(profile, metrics);
  const bottleneck = findBottleneck(profile, metrics);
  const leaks = estimateLeaks(metrics);

  const strengths = areas
    .flatMap((a) => a.signals.filter((s) => s.positive).map((s) => ({ title: a.label, evidence: s.text })))
    .slice(0, 5);
  const mistakes: Mistake[] = areas
    .flatMap((a) =>
      a.signals
        .filter((s) => !s.positive)
        .map((s) => ({
          title: a.label,
          evidence: s.text,
          impact: (a.score !== null && a.score < 45 ? "high" : "medium") as Mistake["impact"],
          fix: FIXES[a.id],
        })),
    )
    .slice(0, 6);

  const weakest = [...areas].filter((a) => a.score !== null).sort((a, b) => (a.score ?? 0) - (b.score ?? 0))[0];
  return {
    v: 1,
    generatedAt: now.toISOString(),
    generatedBy: "rules",
    businessName: profile.basics.businessName,
    summary: weakest
      ? `Your weakest area is ${weakest.label.toLowerCase()} (${weakest.score}/100). ${leaks[0] ? `Fixing the biggest leak could add about ${leaks[0].monthlyAmount.toLocaleString()} ${profile.numbers.currency} a month.` : ""}`.trim()
      : "Add your key numbers to get a full analysis.",
    overall: overallScore(areas),
    areas,
    strengths,
    mistakes,
    workflow: { steps: profile.workflow.steps.map((s) => s.name), bottleneck },
    leaks,
    currency: profile.numbers.currency || "",
    metrics,
  };
}

const FIXES: Record<AreaId, string> = {
  offer: "Write one sentence that says why you're the best choice, and put it on every post and quote.",
  marketing: "Track where each order came from for one month, then move money to the channels that bring sales.",
  sales: "Reply to every enquiry within 1 hour (use saved quick replies) and follow up on every unanswered quote after 24 hours.",
  operations: "Write down each step as a simple checklist and move order tracking from paper into a shared sheet or app.",
  retention: "Send every customer a thank-you message after delivery and a reason to come back (offer, reminder or loyalty perk).",
  finances: "List costs by category every month and check which products or orders actually make money.",
};

type AiPayload = {
  summary?: string;
  areaJudgements?: Partial<Record<AreaId, { score?: number; reason?: string }>>;
  strengths?: Finding[];
  mistakes?: Mistake[];
  bottleneck?: { step?: string; reason?: string };
};

/**
 * Hybrid report: formulas decide the numeric areas (sales, retention,
 * finances); the AI judges offer, marketing and operations, explains every
 * area, and writes evidence-based strengths and mistakes.
 */
export async function aiHealthReport(profile: BusinessProfile, config: LLMConfig): Promise<HealthReport> {
  const base = rulesHealthReport(profile);
  const raw = await completeChat(
    config,
    [
      {
        role: "system",
        content:
          "You are an experienced small-business consultant. Analyze the owner's business profile. " +
          "Some area scores are already CALCULATED from their numbers: do not change them, only explain them in plain words. " +
          "Score offer, marketing and operations yourself from 0-100 (50 = average small business). " +
          "Every strength and mistake MUST cite evidence from the owner's own answers (quote or paraphrase them). " +
          "Do not invent facts, statistics or competitor details. Use simple English a busy owner understands. " +
          "Mistakes need a concrete fix the owner can start this week. " +
          'Respond with ONLY JSON: {"summary": string (2-3 sentences), ' +
          '"areaJudgements": {"offer"|"marketing"|"operations"|"sales"|"retention"|"finances": {"score"?: number, "reason": string}}, ' +
          '"strengths": [{"title": string, "evidence": string}] (2-4), ' +
          '"mistakes": [{"title": string, "evidence": string, "impact": "high"|"medium"|"low", "fix": string}] (3-5), ' +
          '"bottleneck": {"step": string (exact workflow step name), "reason": string}}',
      },
      {
        role: "user",
        content: JSON.stringify({
          profile,
          calculated: base.areas.filter((a) => a.source === "calculated").map((a) => ({ area: a.id, score: a.score, facts: a.reason })),
          metrics: base.metrics,
        }),
      },
    ],
    { maxTokens: 1600, temperature: 0.2 },
  );

  let ai: AiPayload;
  try {
    ai = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1)) as AiPayload;
  } catch {
    return base;
  }

  const areas = base.areas.map((area) => {
    const j = ai.areaJudgements?.[area.id];
    const reason = typeof j?.reason === "string" && j.reason.length > 10 ? j.reason.slice(0, 400) : area.reason;
    if (area.source === "calculated") return { ...area, reason };
    const score = typeof j?.score === "number" && j.score >= 0 && j.score <= 100 ? Math.round(j.score) : area.score;
    return { ...area, score, reason, source: "ai" as const, confidence: "medium" as const };
  });

  const strengths = Array.isArray(ai.strengths)
    ? ai.strengths.filter((s) => s?.title && s?.evidence).slice(0, 4)
    : base.strengths;
  const mistakes = Array.isArray(ai.mistakes)
    ? ai.mistakes
        .filter((m) => m?.title && m?.evidence && m?.fix)
        .map((m) => ({ ...m, impact: (["high", "medium", "low"].includes(m.impact) ? m.impact : "medium") as Mistake["impact"] }))
        .slice(0, 5)
    : base.mistakes;

  const aiStep = profile.workflow.steps.findIndex((s) => s.name.trim().toLowerCase() === ai.bottleneck?.step?.trim().toLowerCase());
  const bottleneck =
    aiStep !== -1 && ai.bottleneck?.reason ? { stepIndex: aiStep, reason: ai.bottleneck.reason.slice(0, 300) } : base.workflow.bottleneck;

  return {
    ...base,
    generatedBy: "ai",
    summary: typeof ai.summary === "string" && ai.summary.length > 20 ? ai.summary.slice(0, 600) : base.summary,
    overall: overallScore(areas),
    areas,
    strengths: strengths.length ? strengths : base.strengths,
    mistakes: mistakes.length ? mistakes : base.mistakes,
    workflow: { ...base.workflow, bottleneck },
  };
}
