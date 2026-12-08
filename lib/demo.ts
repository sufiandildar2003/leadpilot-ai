import type { ChatEvent, ClientMessage } from "./events";
import { retrieve } from "./kb";
import { dispatchLead } from "./leads/dispatch";
import { leadSchema } from "./leads/schema";
import { scoreLead } from "./leads/score";
import type { Tenant } from "./tenant/types";

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const NAME_RE = /\b(?:my name is|i am|i'm|this is)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i;
const LEAD_INTENT =
  /\b(call|demo|quote|audit|contact|get started|sign up|talk to|book|booking|appointment|viewing|valuation|consultation|hire)\b/i;

/**
 * Demo mode: runs when no LLM key is configured, so the public demo never
 * breaks and costs nothing. Uses the same retrieval and lead pipeline,
 * with templated answers instead of a language model.
 */
export async function* runDemo(tenant: Tenant, history: ClientMessage[]): AsyncGenerator<ChatEvent> {
  const last = [...history].reverse().find((m) => m.role === "user")?.content ?? "";
  const email = last.match(EMAIL_RE)?.[0];

  if (email) {
    const name = last.match(NAME_RE)?.[1] ?? "Website visitor";
    const need =
      history
        .filter((m) => m.role === "user")
        .map((m) => m.content.replace(EMAIL_RE, "").trim())
        .filter((t) => t.length > 5)
        .slice(-2)
        .join(" — ")
        .slice(0, 480) || `Wants to ${tenant.leadGoal}`;

    const parsed = leadSchema.safeParse({ name, email, need });
    if (!parsed.success) {
      yield { type: "lead", status: "invalid", issues: parsed.error.issues.map((i) => i.message) };
      yield* typed("That email doesn't look right. Could you double-check it?");
      return;
    }
    const lead = scoreLead(parsed.data, { id: tenant.id, name: tenant.name });
    await dispatchLead(lead);
    yield { type: "lead", status: "saved", tier: lead.tier };
    yield* typed(
      `Thanks${name !== "Website visitor" ? `, ${name}` : ""}! I've passed your details to the ${tenant.name} team. They'll contact ${email} within one business day.`,
    );
    return;
  }

  if (LEAD_INTENT.test(last)) {
    yield* typed(
      `Happy to help you ${tenant.leadGoal}! Please share your full name, email and a one-line description of what you need (e.g. "My name is Sara Khan, sara@company.com, ...").`,
    );
    return;
  }

  const context = retrieve(tenant, last, 2);
  if (!context.length) {
    yield* typed(
      `I don't have that information yet. I can connect you with the ${tenant.name} team. Just share your name and email.`,
    );
    return;
  }

  yield {
    type: "sources",
    sources: context.map((c, i) => ({ n: i + 1, id: c.id, title: c.title })),
  };
  const summary = context[0].text.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ");
  yield* typed(`${summary} [1]\n\nWould you like me to help you ${tenant.leadGoal}?`);
}

/** Streams a canned answer in small pieces so demo mode feels like the live model. */
async function* typed(text: string): AsyncGenerator<ChatEvent> {
  const parts = text.match(/\S+\s*/g) ?? [text];
  for (const part of parts) {
    yield { type: "text", delta: part };
    await new Promise((r) => setTimeout(r, 18));
  }
}
