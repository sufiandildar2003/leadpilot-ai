import { z } from "zod";
import { aiGrowthPlan, rulesGrowthPlan } from "@/lib/advisor/plan";
import { reportForPlanSchema } from "@/lib/advisor/plan/schema";
import type { HealthReport } from "@/lib/advisor/report";
import { profileSchema } from "@/lib/advisor/schema";
import type { BusinessProfile } from "@/lib/advisor/types";
import { getLLMConfig } from "@/lib/llm/openai";
import { RateLimiter } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const limiter = new RateLimiter(4, 60_000);

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonymous";
  if (!limiter.check(ip).allowed) return Response.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });

  const parsed = z
    .object({ profile: profileSchema, report: reportForPlanSchema })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid profile or report. Regenerate the report and try again." }, { status: 400 });

  const profile = parsed.data.profile as BusinessProfile;
  const report = parsed.data.report as unknown as HealthReport;
  const config = getLLMConfig();
  const plan = config
    ? await aiGrowthPlan(profile, report, config).catch((err) => {
        console.error("[advisor] AI plan failed, using rules", err);
        return rulesGrowthPlan(profile, report);
      })
    : rulesGrowthPlan(profile, report);

  return Response.json({ plan });
}
