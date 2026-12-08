import type { Lead, LeadTier, ScoredLead } from "./types";

const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "yahoo.com",
  "hotmail.com",
  "outlook.com",
  "aol.com",
  "icloud.com",
  "proton.me",
  "protonmail.com",
]);

/** Buying signals that work for any industry. */
const HIGH_INTENT =
  /\b(asap|urgent|urgently|today|tomorrow|this week|deadline|ready to|quote|pricing|budget|book|booking|switch|switching|replace|backlog|losing)\b/i;

/**
 * Rule-based lead scoring so the business can contact the best leads first.
 * Transparent on purpose: every point comes with a human-readable reason.
 */
export function scoreLead(
  lead: Lead,
  business: { id: string; name: string },
  now: Date = new Date(),
): ScoredLead {
  let score = 0;
  const reasons: string[] = [];
  const add = (points: number, reason: string) => {
    score += points;
    reasons.push(`+${points} ${reason}`);
  };

  if (lead.timeline === "asap") add(30, "wants to start as soon as possible");
  else if (lead.timeline === "1-3 months") add(15, "plans to start within 3 months");

  const domain = lead.email.split("@")[1]?.toLowerCase() ?? "";
  if (domain && !FREE_EMAIL_DOMAINS.has(domain)) add(15, "uses a company email domain");

  if (HIGH_INTENT.test(lead.need)) add(20, "shows clear buying intent");
  if (lead.phone) add(15, "shared a phone number");
  if (lead.company) add(10, "named their company");

  const tier: LeadTier = score >= 50 ? "hot" : score >= 25 ? "warm" : "cold";
  return {
    ...lead,
    score,
    tier,
    reasons,
    createdAt: now.toISOString(),
    business,
    source: "leadpilot-chat",
  };
}
