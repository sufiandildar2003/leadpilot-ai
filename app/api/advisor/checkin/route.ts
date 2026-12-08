import { rulesMonthlySummary, type CheckIn } from "@/lib/advisor/checkins";
import { checkInSummaryRequestSchema } from "@/lib/advisor/checkins/schema";
import { aiMonthlySummary } from "@/lib/advisor/checkins/summary";
import type { GrowthPlan } from "@/lib/advisor/plan";
import { getLLMConfig } from "@/lib/llm/openai";
import { RateLimiter } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const limiter = new RateLimiter(6, 60_000);

/** Writes the month-in-review for the latest check-in. */
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonymous";
  if (!limiter.check(ip).allowed) return Response.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });

  const parsed = checkInSummaryRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid check-in data." }, { status: 400 });

  const history = parsed.data.history as CheckIn[];
  const plan = parsed.data.plan as GrowthPlan | undefined;
  const { currency } = parsed.data;
  const config = getLLMConfig();
  const fallback = () => rulesMonthlySummary(history[history.length - 2], history[history.length - 1], currency);
  const summary = config
    ? await aiMonthlySummary(history, plan, currency, config).catch((err) => {
        console.error("[advisor] check-in summary failed, using rules", err);
        return fallback();
      })
    : fallback();

  return Response.json({ summary });
}
