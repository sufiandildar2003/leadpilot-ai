import type { LeadTier } from "../leads/types";
import { getStore } from "./store";
import { keywords, redactPII } from "./text";
import type { ConversationEvent } from "./types";

/** Builds a privacy-safe analytics event from one visitor question. */
export function toEvent(input: {
  tenantId: string;
  question: string;
  answered: boolean;
  lead?: LeadTier;
  mode: "live" | "demo";
  now?: number;
}): ConversationEvent {
  const question = redactPII(input.question).slice(0, 300);
  return {
    v: 1,
    ts: input.now ?? Date.now(),
    tenantId: input.tenantId,
    question,
    keywords: keywords(question),
    answered: input.answered,
    lead: input.lead,
    mode: input.mode,
  };
}

/** Fire-and-forget: analytics must never break the chat. */
export async function recordQuestion(input: Parameters<typeof toEvent>[0]): Promise<void> {
  try {
    await getStore().add(toEvent(input));
  } catch (err) {
    console.warn("[insights] could not record event", err);
  }
}
