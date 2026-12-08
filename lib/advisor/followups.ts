import { completeChat, type LLMConfig } from "../llm/openai";
import { ruleFollowUps } from "./completeness";
import type { BusinessProfile } from "./types";

/**
 * Asks the AI which details are missing or vague and turns them into 2–4
 * short follow-up questions. Falls back to rule-based questions.
 */
export async function aiFollowUps(profile: BusinessProfile, config: LLMConfig): Promise<string[]> {
  const fallback = ruleFollowUps(profile);
  const raw = await completeChat(
    config,
    [
      {
        role: "system",
        content:
          "You are a small-business consultant preparing to analyze a business. Read the owner's profile and find the " +
          "2-4 most important details that are missing, vague or contradictory and that you need to judge their sales " +
          "process, workflow and growth potential. Ask about concrete facts (numbers, steps, examples), one thing per " +
          "question, in plain simple English, max 25 words each. Do not ask about anything already answered. " +
          'Respond with ONLY JSON: {"questions": string[]}',
      },
      { role: "user", content: JSON.stringify({ ...profile, followUps: undefined }) },
    ],
    { maxTokens: 400, temperature: 0.2 },
  );

  try {
    const json = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1)) as { questions?: unknown };
    const questions = Array.isArray(json.questions)
      ? json.questions.filter((q): q is string => typeof q === "string" && q.length > 5 && q.length < 300).slice(0, 4)
      : [];
    return questions.length >= 2 ? questions : fallback;
  } catch {
    return fallback;
  }
}
