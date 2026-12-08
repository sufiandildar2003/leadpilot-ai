import { createHmac } from "node:crypto";
import type { ScoredLead } from "./types";

export type DispatchResult = {
  webhook: "sent" | "skipped" | "failed";
  email: "sent" | "skipped" | "failed";
};

/** HMAC-SHA256 signature so the n8n workflow can reject forged requests. */
export function signPayload(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

/**
 * Sends a qualified lead to the automation layer:
 *  1. n8n webhook (Google Sheets + Slack/email alerts live in the workflow)
 *  2. Optional instant email alert through the Resend API
 * Both are optional so the demo works with zero configuration.
 */
export async function dispatchLead(
  lead: ScoredLead,
  env: Record<string, string | undefined> = process.env,
): Promise<DispatchResult> {
  const result: DispatchResult = { webhook: "skipped", email: "skipped" };
  const body = JSON.stringify(lead);

  if (env.N8N_WEBHOOK_URL) {
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (env.WEBHOOK_SECRET) headers["X-LeadPilot-Signature"] = signPayload(body, env.WEBHOOK_SECRET);
      const res = await fetch(env.N8N_WEBHOOK_URL, {
        method: "POST",
        headers,
        body,
        signal: AbortSignal.timeout(8000),
      });
      result.webhook = res.ok ? "sent" : "failed";
    } catch {
      result.webhook = "failed";
    }
  }

  if (env.RESEND_API_KEY && env.LEAD_ALERT_EMAIL) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.RESEND_FROM || "LeadPilot <onboarding@resend.dev>",
          to: [env.LEAD_ALERT_EMAIL],
          subject: `[${lead.tier.toUpperCase()}] New ${lead.business.name} lead: ${lead.name}`,
          text: formatLeadEmail(lead),
        }),
        signal: AbortSignal.timeout(8000),
      });
      result.email = res.ok ? "sent" : "failed";
    } catch {
      result.email = "failed";
    }
  }

  return result;
}

export function formatLeadEmail(lead: ScoredLead): string {
  return [
    `New ${lead.tier} lead for ${lead.business.name} (score ${lead.score})`,
    "",
    `Name: ${lead.name}`,
    `Email: ${lead.email}`,
    lead.phone ? `Phone: ${lead.phone}` : null,
    lead.company ? `Company: ${lead.company}` : null,
    lead.timeline ? `Timeline: ${lead.timeline}` : null,
    `Need: ${lead.need}`,
    "",
    "Why this score:",
    ...lead.reasons.map((r) => `  ${r}`),
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}
