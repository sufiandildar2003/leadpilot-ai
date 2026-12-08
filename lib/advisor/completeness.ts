import type { BusinessProfile, SectionId } from "./types";

const filled = (v: string | undefined) => Boolean(v && v.trim().length > 0);
const num = (v: string) => {
  const n = Number(v.replace(/[, ]/g, ""));
  return Number.isFinite(n) && v.trim() !== "" ? n : null;
};

/** 0..1 completion of a form section, used for the progress bar. */
export function sectionCompletion(p: BusinessProfile, id: SectionId): number {
  const ratio = (checks: boolean[]) => checks.filter(Boolean).length / checks.length;
  switch (id) {
    case "basics":
      return ratio([filled(p.basics.businessName), filled(p.basics.industry), filled(p.basics.location), filled(p.basics.teamSize), p.basics.model !== ""]);
    case "offer":
      return ratio([filled(p.offer.products), filled(p.offer.priceRange), filled(p.offer.uniqueValue)]);
    case "customers":
      return ratio([filled(p.customers.target), p.customers.channels.length > 0, filled(p.customers.repeatRate)]);
    case "workflow": {
      const steps = p.workflow.steps.filter((s) => filled(s.name));
      return steps.length ? ratio(steps.map((s) => filled(s.howItWorks))) : 0;
    }
    case "numbers":
      return ratio([
        filled(p.numbers.leadsPerMonth),
        filled(p.numbers.salesPerMonth),
        filled(p.numbers.avgOrderValue),
        filled(p.numbers.monthlyCosts),
        filled(p.numbers.responseTimeHours),
      ]);
    case "marketing":
      return p.marketing.some((m) => filled(m.channel)) ? 1 : 0;
    case "competitors":
      return p.competitors.some((c) => filled(c.name)) ? 1 : 0;
    case "goals":
      return ratio([filled(p.goals.goal12Months), filled(p.goals.biggestProblems)]);
  }
}

/** Minimum needed before analysis makes sense. */
export function isReadyForAnalysis(p: BusinessProfile): boolean {
  return (
    filled(p.basics.businessName) &&
    filled(p.basics.industry) &&
    filled(p.offer.products) &&
    p.workflow.steps.some((s) => filled(s.howItWorks)) &&
    filled(p.goals.biggestProblems)
  );
}

/**
 * Follow-up questions for missing or vague answers, most important first.
 * Used when no LLM is configured, and as a safety net for the AI version.
 */
export function ruleFollowUps(p: BusinessProfile, max = 4): string[] {
  const q: string[] = [];
  const leads = num(p.numbers.leadsPerMonth);
  const sales = num(p.numbers.salesPerMonth);

  if (leads === null || sales === null)
    q.push("Roughly how many enquiries do you get per month, and how many of them become paying customers?");
  else if (leads > 0 && sales / leads < 0.1)
    q.push(`Only about ${Math.round((sales / leads) * 100)}% of enquiries buy. What are the most common reasons people don't go ahead?`);

  if (!filled(p.numbers.responseTimeHours)) q.push("How quickly do you usually reply to a new enquiry, and who replies?");

  const vagueStep = p.workflow.steps.find((s) => filled(s.name) && (!filled(s.howItWorks) || s.howItWorks.trim().length < 15));
  if (vagueStep) q.push(`What exactly happens at the "${vagueStep.name}" step, who does it, and what tools do they use?`);

  if (!filled(p.offer.uniqueValue)) q.push("Why do customers choose you instead of a competitor? What do they say they like most?");
  if (!p.competitors.some((c) => filled(c.name))) q.push("Name one or two businesses your customers compare you with.");
  if (!filled(p.customers.repeatRate)) q.push("Roughly what share of your customers buy from you again?");
  if (!filled(p.numbers.monthlyCosts)) q.push("What are your biggest monthly costs (rent, salaries, ads, materials…)?");
  if (p.goals.biggestProblems.trim().length < 25)
    q.push("Can you describe your biggest problem with a recent real example?");

  return q.slice(0, max);
}
