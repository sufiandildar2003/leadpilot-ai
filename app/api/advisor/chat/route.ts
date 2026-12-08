import { z } from "zod";
import { runAdvisorChat, runAdvisorDemo, type AdvisorEvent } from "@/lib/advisor/chat/agent";
import { buildAdvisorContext } from "@/lib/advisor/chat/context";
import type { CheckIn } from "@/lib/advisor/checkins";
import { checkInSchema } from "@/lib/advisor/checkins/schema";
import { reportForPlanSchema } from "@/lib/advisor/plan/schema";
import type { HealthReport } from "@/lib/advisor/report";
import { profileSchema } from "@/lib/advisor/schema";
import type { BusinessProfile } from "@/lib/advisor/types";
import { getLLMConfig } from "@/lib/llm/openai";
import { RateLimiter } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const messageLimiter = new RateLimiter(15, 60_000);
// Hard server-side cap on paid web searches, whatever the browser says.
const searchLimiter = new RateLimiter(10, 60 * 60_000);

const bodySchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(4000) }))
    .min(1)
    .max(40),
  profile: profileSchema,
  report: reportForPlanSchema,
  checkIns: z.array(checkInSchema).max(7).default([]),
  searchesUsed: z.number().int().min(0).max(100).default(0),
});

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonymous";
  if (!messageLimiter.check(ip).allowed) return Response.json({ error: "Too many messages. Please wait a moment." }, { status: 429 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request. Try regenerating your report." }, { status: 400 });

  const { profile, report, checkIns, searchesUsed } = parsed.data;
  const history = parsed.data.messages.slice(-12);
  if (history.at(-1)?.role !== "user") return Response.json({ error: "The last message must be from the owner." }, { status: 400 });

  const brief = buildAdvisorContext(profile as BusinessProfile, report as unknown as HealthReport, checkIns as CheckIn[]);
  const config = getLLMConfig();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: AdvisorEvent) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      send({ type: "meta", mode: config ? "live" : "demo" });
      try {
        const events = config
          ? runAdvisorChat(brief, history, config, {
              tavilyKey: process.env.TAVILY_API_KEY,
              searchesUsed,
              allowSearch: () => searchLimiter.check(ip).allowed,
              signal: req.signal,
            })
          : runAdvisorDemo();
        for await (const e of events) send(e);
      } catch (err) {
        console.error("[advisor-chat] error", err);
        send({ type: "error", message: "Sorry, something went wrong. Please try again." });
      } finally {
        send({ type: "done" });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
