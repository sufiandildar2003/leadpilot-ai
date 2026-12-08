import type { BusinessProfile } from "./types";

/**
 * Parses money written the way owners actually write it:
 * "Rs 6,500", "15k", "2 lac", "1.5 lakh", "1.2m", "290000".
 */
export function parseAmount(text: string): number | null {
  const m = text
    .toLowerCase()
    .replace(/,/g, "")
    .match(/(\d+(?:\.\d+)?)\s*(k|thousand|lac|lakh|lakhs|m|mn|million|cr|crore)?\b/);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2] ?? "";
  const mult =
    unit === "k" || unit === "thousand"
      ? 1e3
      : unit.startsWith("lac") || unit.startsWith("lakh")
        ? 1e5
        : unit === "m" || unit === "mn" || unit === "million"
          ? 1e6
          : unit === "cr" || unit === "crore"
            ? 1e7
            : 1;
  return n * mult;
}

/** Sums every amount in free text like "rent 50k, salaries 1.2 lac, ads 20k". */
export function sumAmounts(text: string): number | null {
  const matches = text
    .toLowerCase()
    .replace(/,(?=\d{3}\b)/g, "")
    .match(/\d+(?:\.\d+)?\s*(?:k|thousand|lakhs|lakh|lac|mn|million|m|crore|cr)?\b/g);
  if (!matches) return null;
  const total = matches.reduce((sum, part) => sum + (parseAmount(part) ?? 0), 0);
  return total > 0 ? total : null;
}

/** "30%" -> 0.3, "30" -> 0.3, "0.3" -> 0.3 */
export function parsePercent(text: string): number | null {
  const m = text.replace(",", ".").match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const n = Number(m[1]);
  if (n <= 1 && !text.includes("%")) return n;
  return n <= 100 ? n / 100 : null;
}

export type Metrics = {
  leads: number | null;
  sales: number | null;
  conversionRate: number | null;
  replyHours: number | null;
  repeatRate: number | null;
  avgOrderValue: number | null;
  revenue: number | null;
  revenueSource: "given" | "estimated" | null;
  costs: number | null;
  margin: number | null;
  marketingSpend: number;
  costPerSale: number | null;
  channelCount: number;
  stepsDescribed: number;
  stepsTotal: number;
  hasFollowUpStep: boolean;
  competitorCount: number;
  /** Numbers the owner didn't provide, which lowers confidence. */
  missing: string[];
};

const NONE = /^(none|nothing|no|n\/a|na|-|not yet)\.?$/i;

export function computeMetrics(p: BusinessProfile): Metrics {
  const leads = parseAmount(p.numbers.leadsPerMonth);
  const sales = parseAmount(p.numbers.salesPerMonth);
  const aov = parseAmount(p.numbers.avgOrderValue);
  const givenRevenue = parseAmount(p.numbers.monthlyRevenue);
  const revenue = givenRevenue ?? (sales !== null && aov !== null ? sales * aov : null);
  const costs = sumAmounts(p.numbers.monthlyCosts);
  const marketingSpend = p.marketing.reduce((sum, m) => sum + (parseAmount(m.monthlySpend) ?? 0), 0);

  const steps = p.workflow.steps.filter((s) => s.name.trim());
  const described = steps.filter((s) => s.howItWorks.trim() && !NONE.test(s.howItWorks.trim()));
  const followUp = steps.find((s) => /follow|after.?sale|retention|review|repeat/i.test(s.name));
  const hasFollowUpStep = Boolean(followUp && followUp.howItWorks.trim() && !NONE.test(followUp.howItWorks.trim()));

  const missing: string[] = [];
  if (leads === null) missing.push("enquiries per month");
  if (sales === null) missing.push("sales per month");
  if (aov === null) missing.push("average order value");
  if (costs === null) missing.push("monthly costs");
  if (parseAmount(p.numbers.responseTimeHours) === null) missing.push("reply time");
  if (parsePercent(p.customers.repeatRate) === null) missing.push("repeat customer rate");

  return {
    leads,
    sales,
    conversionRate: leads && sales !== null && leads > 0 ? Math.min(1, sales / leads) : null,
    replyHours: parseAmount(p.numbers.responseTimeHours),
    repeatRate: parsePercent(p.customers.repeatRate),
    avgOrderValue: aov,
    revenue,
    revenueSource: givenRevenue !== null ? "given" : revenue !== null ? "estimated" : null,
    costs,
    margin: revenue && costs !== null ? (revenue - costs) / revenue : null,
    marketingSpend,
    costPerSale: sales && marketingSpend > 0 ? marketingSpend / sales : null,
    channelCount: p.customers.channels.length,
    stepsDescribed: described.length,
    stepsTotal: steps.length,
    hasFollowUpStep,
    competitorCount: p.competitors.filter((c) => c.name.trim()).length,
    missing,
  };
}
