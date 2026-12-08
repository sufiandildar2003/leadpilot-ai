import type { Metrics } from "./metrics";
import type { BusinessProfile } from "./types";

export const AREAS = [
  { id: "offer", label: "Offer", source: "ai" },
  { id: "marketing", label: "Marketing", source: "ai" },
  { id: "sales", label: "Sales process", source: "calculated" },
  { id: "operations", label: "Operations", source: "ai" },
  { id: "retention", label: "Customer retention", source: "calculated" },
  { id: "finances", label: "Finances", source: "calculated" },
] as const;

export type AreaId = (typeof AREAS)[number]["id"];

export type Signal = { text: string; positive: boolean };

export type AreaScore = {
  id: AreaId;
  label: string;
  /** null when there isn't enough data to score fairly. */
  score: number | null;
  /** calculated = exact formula on the owner's numbers; ai = judged by the AI; rules = rule-based estimate (no AI). */
  source: "calculated" | "ai" | "rules";
  confidence: "high" | "medium" | "low";
  reason: string;
  signals: Signal[];
};

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const pct = (n: number) => `${Math.round(n * 100)}%`;
const band = (value: number, bands: Array<[number, number]>) => bands.find(([min]) => value >= min)?.[1] ?? bands[bands.length - 1][1];

/**
 * Rule-based scores for all six areas. Sales, retention and finances are the
 * "calculated" anchors (pure maths on the owner's numbers). The other three
 * are baselines the AI refines with reasons.
 */
export function ruleScores(p: BusinessProfile, m: Metrics): AreaScore[] {
  return AREAS.map((area) => {
    const signals: Signal[] = [];
    const add = (text: string, positive: boolean) => signals.push({ text, positive });
    let score: number | null = null;
    let confidence: AreaScore["confidence"] = "medium";

    switch (area.id) {
      case "sales": {
        if (m.conversionRate !== null) {
          score = band(m.conversionRate, [[0.3, 85], [0.2, 70], [0.1, 55], [0.05, 40], [0, 25]]);
          add(`${pct(m.conversionRate)} of enquiries become customers (${m.sales} of ${m.leads})`, m.conversionRate >= 0.2);
          confidence = "high";
        }
        if (m.replyHours !== null) {
          const adj = m.replyHours <= 1 ? 10 : m.replyHours <= 4 ? 0 : m.replyHours <= 12 ? -10 : -20;
          score = score === null ? null : score + adj;
          add(`Replies to new enquiries in about ${m.replyHours} hour${m.replyHours === 1 ? "" : "s"}`, m.replyHours <= 1);
        } else confidence = "medium";
        break;
      }
      case "retention": {
        if (m.repeatRate !== null) {
          score = band(m.repeatRate, [[0.4, 85], [0.25, 65], [0.1, 45], [0, 25]]);
          add(`${pct(m.repeatRate)} of customers buy again`, m.repeatRate >= 0.25);
          confidence = "high";
        }
        if (!m.hasFollowUpStep) {
          score = score === null ? null : score - 15;
          add("No follow-up after a sale", false);
        } else add("Has a follow-up step after the sale", true);
        if (/late|slow|rude|wrong|delay/i.test(p.customers.complaints)) add("Complaints mention delays or service issues", false);
        break;
      }
      case "finances": {
        if (m.margin !== null) {
          score = m.margin < 0 ? 10 : band(m.margin, [[0.3, 85], [0.15, 65], [0.05, 45], [0, 25]]);
          add(`About ${pct(m.margin)} of revenue is left after costs`, m.margin >= 0.15);
          confidence = m.revenueSource === "given" ? "high" : "medium";
        }
        if (m.costPerSale !== null && m.avgOrderValue) {
          const share = m.costPerSale / m.avgOrderValue;
          add(`Marketing costs about ${pct(share)} of each order's value`, share <= 0.15);
          if (score !== null && share > 0.3) score -= 10;
        }
        break;
      }
      case "offer": {
        score = 50;
        if (p.offer.uniqueValue.trim().length > 20) (score += 15), add("Clear reason why customers choose you", true);
        else add("No clear reason why customers should choose you", false);
        if (p.offer.bestSeller.trim()) (score += 5), add(`Known best-seller: ${p.offer.bestSeller.trim().slice(0, 60)}`, true);
        if (/price|expensive|costly|high/i.test(p.customers.complaints)) (score -= 10), add("Customers say prices feel high", false);
        confidence = "low";
        break;
      }
      case "marketing": {
        score = m.channelCount === 0 ? 30 : m.channelCount === 1 ? 45 : m.channelCount <= 3 ? 60 : 70;
        add(`Customers come from ${m.channelCount} channel${m.channelCount === 1 ? "" : "s"}`, m.channelCount >= 2);
        if (p.marketing.some((x) => (parseFloat(x.monthlySpend) || 0) > 0 && /not sure|don'?t know|no idea|unclear/i.test(x.result)))
          (score -= 15), add("Paying for marketing without knowing what it brings", false);
        if (p.customers.channels.some((c) => /referral/i.test(c))) add("Gets word-of-mouth referrals", true);
        confidence = "low";
        break;
      }
      case "operations": {
        const ratio = m.stepsTotal ? m.stepsDescribed / m.stepsTotal : 0;
        score = 40 + ratio * 30;
        add(`${m.stepsDescribed} of ${m.stepsTotal} workflow steps clearly defined`, ratio >= 0.8);
        if (/notebook|paper|manual|by hand/i.test(p.workflow.tools)) (score -= 10), add("Orders tracked manually (notebook or paper)", false);
        if (/overload|no time|too busy|burn|alone/i.test(p.goals.biggestProblems)) (score -= 10), add("Owner is overloaded", false);
        confidence = "low";
        break;
      }
    }

    return {
      id: area.id,
      label: area.label,
      score: score === null ? null : clamp(score),
      source: area.source === "calculated" ? "calculated" : "rules",
      confidence: score === null ? "low" : confidence,
      reason: signals.map((s) => s.text).join(". ") || "Not enough information to score this area yet.",
      signals,
    };
  });
}

export function overallScore(areas: AreaScore[]): number | null {
  const scored = areas.filter((a) => a.score !== null);
  if (scored.length < 3) return null;
  return Math.round(scored.reduce((sum, a) => sum + (a.score ?? 0), 0) / scored.length);
}
