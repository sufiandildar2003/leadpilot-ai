import { z } from "zod";
import { aiHealthReport, rulesHealthReport } from "@/lib/advisor/report";
import { profileSchema } from "@/lib/advisor/schema";
import type { BusinessProfile } from "@/lib/advisor/types";
import { getLLMConfig } from "@/lib/llm/openai";
import { RateLimiter } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const limiter = new RateLimiter(4, 60_000); // reports use a large AI call

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonymous";
  if (!limiter.check(ip).allowed) return Response.json({ error: "Too many reports. Please wait a minute." }, { status: 429 });

  const parsed = z.object({ profile: profileSchema }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid profile." }, { status: 400 });

  const profile = parsed.data.profile as BusinessProfile;
  const config = getLLMConfig();
  const report = config
    ? await aiHealthReport(profile, config).catch((err) => {
        console.error("[advisor] AI report failed, using rules", err);
        return rulesHealthReport(profile);
      })
    : rulesHealthReport(profile);

  return Response.json({ report });
}
