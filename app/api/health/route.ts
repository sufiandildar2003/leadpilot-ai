import { getLLMConfig } from "@/lib/llm/openai";
import { PRESETS } from "@/lib/tenant/presets";

export const dynamic = "force-dynamic";

export function GET() {
  const config = getLLMConfig();
  return Response.json({
    status: "ok",
    mode: config ? "live" : "demo",
    model: config?.model ?? null,
    fallbackModel: config?.fallbackModel ?? null,
    demoBusinesses: PRESETS.map((p) => p.id),
    storage: process.env.UPSTASH_REDIS_REST_URL ? "upstash" : "memory",
    automation: {
      n8nWebhook: Boolean(process.env.N8N_WEBHOOK_URL),
      emailAlerts: Boolean(process.env.RESEND_API_KEY && process.env.LEAD_ALERT_EMAIL),
    },
  });
}
