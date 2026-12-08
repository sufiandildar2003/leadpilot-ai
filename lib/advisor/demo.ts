import { buildCheckIn, baselineFromReport, inputFromProfile, monthOf, rulesMonthlySummary, upsertCheckIn, type CheckIn } from "./checkins";
import { rulesGrowthPlan } from "./plan";
import { rulesHealthReport, type HealthReport } from "./report";
import type { BusinessProfile } from "./types";

const DAY = 24 * 3600 * 1000;

/** Three fictional months of progress: replies get faster first, then repeat orders grow. */
const MONTHS = [
  {
    leadsPerMonth: "175",
    salesPerMonth: "50",
    avgOrderValue: "6500",
    monthlyRevenue: "325000",
    repeatRate: "30%",
    responseTimeHours: "2",
    whatChanged: "Set up WhatsApp quick replies and started following up on quotes.",
  },
  {
    leadsPerMonth: "190",
    salesPerMonth: "58",
    avgOrderValue: "6800",
    monthlyRevenue: "394000",
    repeatRate: "34%",
    responseTimeHours: "1",
    whatChanged: "Thank-you messages after every order; started asking how people found us.",
  },
  {
    leadsPerMonth: "200",
    salesPerMonth: "64",
    avgOrderValue: "7000",
    monthlyRevenue: "448000",
    repeatRate: "38%",
    responseTimeHours: "1",
    whatChanged: "Launched a birthday-cake bundle. Paused boosted posts that brought no orders.",
  },
];

/**
 * A complete sample workspace for demos: profile, Health Report, a growth plan
 * with some actions done, and three months of check-ins. Everything comes from
 * the same rule-based engines real users get; nothing is fabricated research.
 */
export function buildDemoWorkspace(example: BusinessProfile, now: Date = new Date()): {
  profile: BusinessProfile;
  report: HealthReport;
  checkIns: CheckIn[];
} {
  const start = new Date(now.getTime() - 95 * DAY);
  const profile: BusinessProfile = {
    ...example,
    updatedAt: start.toISOString(),
    followUps: [
      { question: "Roughly how many enquiries never get a reply on the same day?", answer: "Maybe a third, mostly on busy baking days." },
    ],
  };

  const report: HealthReport = { ...rulesHealthReport(profile, start), sample: true };
  const plan = rulesGrowthPlan(profile, report, start);

  // Tick the quick wins over the first two months, in the order a real owner might.
  const doneSchedule: Record<string, number> = { "fast-reply": 6, "quote-follow-up": 12, "thank-you-review": 35, "ask-source": 40, "bundle": 70 };
  report.plan = {
    ...plan,
    actions: plan.actions.map((a) =>
      doneSchedule[a.id] !== undefined ? { ...a, done: true, doneAt: new Date(start.getTime() + doneSchedule[a.id] * DAY).toISOString() } : a,
    ),
  };

  let history = upsertCheckIn([], baselineFromReport(profile, { ...report, plan: undefined }));
  MONTHS.forEach((m, i) => {
    const at = new Date(start.getTime() + (i + 1) * 30 * DAY);
    const input = { ...inputFromProfile(profile, monthOf(at)), ...m };
    const entry = buildCheckIn(profile, input, report, at);
    const prev = history[history.length - 1];
    history = upsertCheckIn(history, { ...entry, summary: rulesMonthlySummary(prev, entry, report.currency) });
  });

  return { profile, report, checkIns: history };
}
