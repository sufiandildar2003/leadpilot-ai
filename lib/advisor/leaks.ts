import type { Metrics } from "./metrics";
import type { BusinessProfile } from "./types";

export type Bottleneck = { stepIndex: number; reason: string } | null;

const NONE = /^(none|nothing|no|n\/a|na|-|not yet)\.?$/i;

/** Picks the workflow step most likely costing customers, with the reason. */
export function findBottleneck(p: BusinessProfile, m: Metrics): Bottleneck {
  const steps = p.workflow.steps;
  if (!steps.length) return null;

  if (m.replyHours !== null && m.replyHours > 4) {
    const i = steps.findIndex((s) => /enquir|inquir|repl|respon|message|contact|lead/i.test(`${s.name} ${s.howItWorks}`));
    if (i !== -1)
      return { stepIndex: i, reason: `Enquiries wait about ${m.replyHours} hours for a reply, and many buyers choose whoever answers first.` };
  }

  const empty = steps.findIndex((s) => s.name.trim() && (!s.howItWorks.trim() || NONE.test(s.howItWorks.trim())));
  if (empty !== -1)
    return { stepIndex: empty, reason: `"${steps[empty].name}" isn't really happening yet, so customers are lost or forgotten here.` };

  if (m.conversionRate !== null && m.conversionRate < 0.15) {
    const i = steps.findIndex((s) => /quote|sale|price|order|close|book/i.test(s.name));
    if (i !== -1) return { stepIndex: i, reason: `Only ${Math.round(m.conversionRate * 100)}% of enquiries buy, so most people drop out at this step.` };
  }
  return null;
}

export type Leak = {
  title: string;
  monthlyAmount: number;
  assumptions: string[];
};

/**
 * Estimates extra monthly revenue from fixing the biggest leaks. Deliberately
 * conservative, and every estimate lists its assumptions so the owner can judge it.
 */
export function estimateLeaks(m: Metrics): Leak[] {
  const leaks: Leak[] = [];
  const aov = m.avgOrderValue;

  if (m.leads && m.conversionRate !== null && aov && m.conversionRate < 0.3) {
    const target = Math.min(0.3, m.conversionRate + 0.05);
    const extraSales = m.leads * (target - m.conversionRate);
    leaks.push({
      title: "Turn more enquiries into customers",
      monthlyAmount: Math.round(extraSales * aov),
      assumptions: [
        `Conversion rises from ${Math.round(m.conversionRate * 100)}% to ${Math.round(target * 100)}% (for example by replying within 1 hour and following up on quotes)`,
        `Enquiries stay at ${m.leads} per month and the average order stays at ${Math.round(aov).toLocaleString()}`,
      ],
    });
  }

  if (m.sales && aov && m.repeatRate !== null && m.repeatRate < 0.4) {
    const target = Math.min(0.4, m.repeatRate + 0.1);
    leaks.push({
      title: "Bring customers back",
      monthlyAmount: Math.round(m.sales * (target - m.repeatRate) * aov),
      assumptions: [
        `Repeat customers rise from ${Math.round(m.repeatRate * 100)}% to ${Math.round(target * 100)}% (for example with a follow-up message and a reason to return)`,
        `Based on ${m.sales} customers a month at the current average order`,
      ],
    });
  }

  return leaks.filter((l) => l.monthlyAmount > 0).sort((a, b) => b.monthlyAmount - a.monthlyAmount);
}
