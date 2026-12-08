import { computeMetrics, type Metrics } from "../metrics";
import type { GrowthPlan, PlanAction } from "../plan";
import type { HealthReport } from "../report";
import { AREAS, overallScore, ruleScores, type AreaId } from "../scoring";
import type { BusinessProfile } from "../types";

/** What the owner types each month (about two minutes). */
export type CheckInInput = {
  month: string; // "YYYY-MM"
  leadsPerMonth: string;
  salesPerMonth: string;
  avgOrderValue: string;
  monthlyRevenue: string;
  monthlyCosts: string;
  repeatRate: string;
  responseTimeHours: string;
  whatChanged: string;
};

export type MonthlySummary = {
  generatedBy: "ai" | "rules";
  headline: string;
  improved: string[];
  worse: string[];
  focus: string;
};

/** One point on the progress timeline. The first point is the baseline from the report. */
export type CheckIn = {
  v: 1;
  id: string;
  month: string;
  createdAt: string;
  baseline?: boolean;
  input: CheckInInput;
  metrics: Pick<Metrics, "leads" | "sales" | "conversionRate" | "replyHours" | "repeatRate" | "avgOrderValue" | "revenue" | "costs" | "margin">;
  overall: number | null;
  areas: Partial<Record<AreaId, number | null>>;
  /** Plan actions ticked by the time of this check-in. */
  actionsDone: string[];
  summary?: MonthlySummary;
};

export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
export const monthOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
export const monthLabel = (m: string) =>
  new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1, 1).toLocaleDateString("en", { month: "short", year: "numeric" });

const pickMetrics = (m: Metrics): CheckIn["metrics"] => ({
  leads: m.leads,
  sales: m.sales,
  conversionRate: m.conversionRate,
  replyHours: m.replyHours,
  repeatRate: m.repeatRate,
  avgOrderValue: m.avgOrderValue,
  revenue: m.revenue,
  costs: m.costs,
  margin: m.margin,
});

export function inputFromProfile(p: BusinessProfile, month: string): CheckInInput {
  return {
    month,
    leadsPerMonth: p.numbers.leadsPerMonth,
    salesPerMonth: p.numbers.salesPerMonth,
    avgOrderValue: p.numbers.avgOrderValue,
    monthlyRevenue: p.numbers.monthlyRevenue,
    monthlyCosts: p.numbers.monthlyCosts,
    repeatRate: p.customers.repeatRate,
    responseTimeHours: p.numbers.responseTimeHours,
    whatChanged: "",
  };
}

function doneIds(plan: GrowthPlan | undefined, by: Date): string[] {
  return (plan?.actions ?? []).filter((a) => a.done && (!a.doneAt || new Date(a.doneAt) <= by)).map((a) => a.id);
}

/**
 * Scores a month. Sales, retention and finances are recalculated from the new
 * numbers; offer, marketing and operations keep the report's judgement, since a
 * numbers form can't tell whether those changed.
 */
export function buildCheckIn(
  profile: BusinessProfile,
  input: CheckInInput,
  report: HealthReport | null,
  now: Date = new Date(),
  baseline = false,
): CheckIn {
  const p: BusinessProfile = {
    ...profile,
    numbers: {
      ...profile.numbers,
      leadsPerMonth: input.leadsPerMonth,
      salesPerMonth: input.salesPerMonth,
      avgOrderValue: input.avgOrderValue,
      monthlyRevenue: input.monthlyRevenue,
      monthlyCosts: input.monthlyCosts,
      responseTimeHours: input.responseTimeHours,
    },
    customers: { ...profile.customers, repeatRate: input.repeatRate },
  };
  const metrics = computeMetrics(p);
  const calculated = ruleScores(p, metrics);
  const areas = calculated.map((a) => {
    if (a.source === "calculated") return a;
    const fromReport = report?.areas.find((r) => r.id === a.id);
    return fromReport ? { ...a, score: fromReport.score } : a;
  });
  return {
    v: 1,
    id: `${input.month}-${now.getTime().toString(36)}`,
    month: input.month,
    createdAt: now.toISOString(),
    ...(baseline ? { baseline: true } : {}),
    input,
    metrics: pickMetrics(metrics),
    overall: overallScore(areas),
    areas: Object.fromEntries(areas.map((a) => [a.id, a.score])),
    actionsDone: doneIds(report?.plan, now),
  };
}

/** The report's own numbers become month 0, so the first check-in already has something to compare with. */
export function baselineFromReport(profile: BusinessProfile, report: HealthReport): CheckIn {
  const at = new Date(report.generatedAt);
  return buildCheckIn(profile, inputFromProfile(profile, monthOf(at)), { ...report, plan: undefined }, at, true);
}

/** Adds a check-in. One regular entry per month (a new one replaces it); only one baseline is kept. */
export function upsertCheckIn(history: CheckIn[], entry: CheckIn): CheckIn[] {
  const rest = history.filter((h) => (entry.baseline ? !h.baseline : h.baseline || h.month !== entry.month));
  return [...rest, entry].sort((a, b) => a.month.localeCompare(b.month) || Number(!!b.baseline) - Number(!!a.baseline));
}

export function isCheckInDue(history: CheckIn[], now: Date = new Date()): boolean {
  if (!history.length) return false;
  const last = history[history.length - 1];
  return now.getTime() - new Date(last.createdAt).getTime() >= 30 * 24 * 3600 * 1000;
}

/** Metrics tracked over time; `better` says which direction is good. */
export const TRACKED = [
  { key: "revenue", label: "Revenue", better: "up", format: "money" },
  { key: "sales", label: "Sales", better: "up", format: "count" },
  { key: "conversionRate", label: "Enquiries that buy", better: "up", format: "percent" },
  { key: "repeatRate", label: "Repeat customers", better: "up", format: "percent" },
  { key: "replyHours", label: "Reply time (hours)", better: "down", format: "hours" },
  { key: "margin", label: "Profit margin", better: "up", format: "percent" },
] as const;
export type TrackedKey = (typeof TRACKED)[number]["key"];

export type Change = { key: TrackedKey; label: string; from: number; to: number; good: boolean; text: string };

export function formatValue(v: number, format: (typeof TRACKED)[number]["format"], currency = ""): string {
  if (format === "percent") return `${Math.round(v * 100)}%`;
  if (format === "money") return `${currency} ${Math.round(v).toLocaleString("en")}`.trim();
  if (format === "hours") return `${Math.round(v * 10) / 10}h`;
  return Math.round(v).toLocaleString("en");
}

/** Month-over-month changes big enough to matter (ignores noise under ~3%). */
export function compareCheckIns(prev: CheckIn, curr: CheckIn, currency = ""): Change[] {
  const out: Change[] = [];
  for (const t of TRACKED) {
    const a = prev.metrics[t.key];
    const b = curr.metrics[t.key];
    if (a === null || b === null || a === undefined || b === undefined) continue;
    const isRate = t.format === "percent";
    const delta = b - a;
    const meaningful = isRate ? Math.abs(delta) >= 0.03 : a === 0 ? delta !== 0 : Math.abs(delta / a) >= 0.03;
    if (!meaningful) continue;
    const good = t.better === "up" ? delta > 0 : delta < 0;
    const pct = !isRate && a !== 0 ? ` (${delta > 0 ? "+" : ""}${Math.round((delta / a) * 100)}%)` : "";
    out.push({
      key: t.key,
      label: t.label,
      from: a,
      to: b,
      good,
      text: `${t.label}: ${formatValue(a, t.format, currency)} → ${formatValue(b, t.format, currency)}${pct}`,
    });
  }
  return out;
}

/** Which tracked number an action is meant to move, read from what it fixes. */
export function metricForAction(action: PlanAction): TrackedKey | null {
  const text = `${action.title} ${action.reasons.map((r) => r.label).join(" ")}`.toLowerCase();
  if (/bring customers back|retention|repeat|come back|thank-you|review/.test(text)) return "repeatRate";
  if (/reply|respon|bottleneck/.test(text)) return "replyHours";
  if (/enquir|quote|sales process|follow up/.test(text)) return "conversionRate";
  if (/cost|financ|profit|margin|price/.test(text)) return "margin";
  if (/marketing|channel|found you|offer|bundle|promise/.test(text)) return "revenue";
  return null;
}

export type PlanResult = {
  actionId: string;
  title: string;
  doneMonth: string;
  metric: TrackedKey;
  label: string;
  before: number;
  after: number;
  good: boolean | null; // null = no clear change
};

/**
 * Lines up finished actions with the number they target: the last check-in
 * before the action was done vs the latest check-in after it. This shows
 * correlation only, never proof that the action caused the change.
 */
export function planVsResults(history: CheckIn[], plan: GrowthPlan | undefined): PlanResult[] {
  if (!plan || history.length < 2) return [];
  const out: PlanResult[] = [];
  for (const a of plan.actions) {
    if (!a.done || !a.doneAt) continue;
    const metric = metricForAction(a);
    if (!metric) continue;
    const t = TRACKED.find((x) => x.key === metric)!;
    const doneMonth = monthOf(new Date(a.doneAt));
    const before = [...history].reverse().find((h) => h.month <= doneMonth && h.metrics[metric] !== null && new Date(h.createdAt) <= new Date(a.doneAt!));
    const after = [...history].reverse().find((h) => new Date(h.createdAt) > new Date(a.doneAt!) && h.metrics[metric] !== null);
    if (!before || !after || before.id === after.id) continue;
    const b = before.metrics[metric]!, c = after.metrics[metric]!;
    const threshold = t.format === "percent" ? 0.03 : Math.abs(b) * 0.03;
    const delta = c - b;
    out.push({
      actionId: a.id,
      title: a.title,
      doneMonth,
      metric,
      label: t.label,
      before: b,
      after: c,
      good: Math.abs(delta) < threshold || (b === 0 && c === 0) ? null : t.better === "up" ? delta > 0 : delta < 0,
    });
  }
  return out;
}

/** Summary without AI: plain statements from the numbers. */
export function rulesMonthlySummary(prev: CheckIn, curr: CheckIn, currency = ""): MonthlySummary {
  const changes = compareCheckIns(prev, curr, currency);
  const improved = changes.filter((c) => c.good).map((c) => c.text);
  const worse = changes.filter((c) => !c.good).map((c) => c.text);
  const worst = changes.filter((c) => !c.good)[0];
  const lowest = (Object.entries(curr.areas) as [AreaId, number | null][])
    .filter(([, s]) => s !== null)
    .sort((a, b) => (a[1] ?? 0) - (b[1] ?? 0))[0];
  const scoreLine =
    prev.overall !== null && curr.overall !== null && prev.overall !== curr.overall
      ? `Overall score ${curr.overall > prev.overall ? "rose" : "fell"} from ${prev.overall} to ${curr.overall}.`
      : changes.length
        ? "Your numbers moved this month."
        : "No big changes this month.";
  return {
    generatedBy: "rules",
    headline: scoreLine,
    improved,
    worse,
    focus: worst
      ? `Focus on ${worst.label.toLowerCase()} next month: it moved the wrong way.`
      : lowest
        ? `Keep going, and put extra effort into ${AREAS.find((a) => a.id === lowest[0])?.label.toLowerCase()}: it's your lowest-scoring area.`
        : "Add more numbers next month for a clearer picture.",
  };
}
