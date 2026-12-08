import { z } from "zod";
import { ResearchUnavailable, runResearch } from "@/lib/advisor/research";
import { profileSchema } from "@/lib/advisor/schema";
import type { BusinessProfile } from "@/lib/advisor/types";
import { getLLMConfig } from "@/lib/llm/openai";
import { RateLimiter } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Each run uses ~8 Tavily credits, so keep it tight.
const limiter = new RateLimiter(2, 60_000);

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonymous";
  if (!limiter.check(ip).allowed) return Response.json({ error: "Please wait a minute before running research again." }, { status: 429 });

  const parsed = z.object({ profile: profileSchema }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid profile." }, { status: 400 });

  try {
    const research = await runResearch(parsed.data.profile as BusinessProfile, process.env.TAVILY_API_KEY, getLLMConfig());
    return Response.json({ research });
  } catch (err) {
    if (err instanceof ResearchUnavailable) return Response.json({ error: err.message, unavailable: true }, { status: 503 });
    console.error("[advisor] research failed", err);
    return Response.json({ error: "Research failed. Please try again later." }, { status: 502 });
  }
}
