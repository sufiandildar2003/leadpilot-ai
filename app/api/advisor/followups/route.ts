import { z } from "zod";
import { ruleFollowUps } from "@/lib/advisor/completeness";
import { aiFollowUps } from "@/lib/advisor/followups";
import { profileSchema } from "@/lib/advisor/schema";
import type { BusinessProfile } from "@/lib/advisor/types";
import { getLLMConfig } from "@/lib/llm/openai";
import { RateLimiter } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const limiter = new RateLimiter(6, 60_000);

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonymous";
  if (!limiter.check(ip).allowed) return Response.json({ error: "Too many requests. Please wait a moment." }, { status: 429 });

  const parsed = z.object({ profile: profileSchema }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid profile." }, { status: 400 });

  const profile = parsed.data.profile as BusinessProfile;
  const config = getLLMConfig();
  const questions = config
    ? await aiFollowUps(profile, config).catch(() => ruleFollowUps(profile))
    : ruleFollowUps(profile);

  return Response.json({ questions, generatedBy: config ? "ai" : "rules" });
}
