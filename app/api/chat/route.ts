import { z } from "zod";
import { runAgent } from "@/lib/agent";
import { runDemo } from "@/lib/demo";
import { encodeEvent, type ChatEvent } from "@/lib/events";
import { recordQuestion } from "@/lib/insights/record";
import type { LeadTier } from "@/lib/leads/types";
import { getLLMConfig } from "@/lib/llm/openai";
import { RateLimiter } from "@/lib/ratelimit";
import { resolveTenant, tenantRefSchema } from "@/lib/tenant/resolve";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const limiter = new RateLimiter(20, 60_000); // 20 messages per minute per IP

const bodySchema = z.object({
  tenant: tenantRefSchema,
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(2000),
      }),
    )
    .min(1)
    .max(30),
});

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonymous";
  const rate = limiter.check(ip);
  if (!rate.allowed) {
    return Response.json(
      { error: "Too many messages. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(rate.retryAfterMs / 1000)) } },
    );
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const tenant = resolveTenant(parsed.data.tenant);
  // Keep the last 12 turns to bound cost and latency.
  const history = parsed.data.messages.slice(-12);
  const question = [...history].reverse().find((m) => m.role === "user")?.content ?? "";
  const config = getLLMConfig();
  const mode = config ? "live" : "demo";
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ChatEvent) => controller.enqueue(encoder.encode(encodeEvent(event)));
      let answered = false;
      let lead: LeadTier | undefined;

      send({ type: "meta", mode });
      try {
        const events = config ? runAgent(tenant, history, config, req.signal) : runDemo(tenant, history);
        for await (const event of events) {
          if (event.type === "sources" && event.sources.length) answered = true;
          if (event.type === "lead" && event.status === "saved") lead = event.tier;
          send(event);
        }
      } catch (err) {
        console.error("[chat] error", err);
        send({ type: "error", message: "Sorry, something went wrong. Please try again." });
      } finally {
        // Analytics: privacy-redacted and recorded after the answer has streamed.
        // Awaited (not fire-and-forget) because serverless functions may freeze once the response closes.
        await recordQuestion({ tenantId: tenant.id, question, answered: answered || Boolean(lead), lead, mode });
        send({ type: "done" });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
