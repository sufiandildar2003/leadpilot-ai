import { z } from "zod";
import { aiReport, getInsights, rulesReport } from "@/lib/insights";
import { getLLMConfig } from "@/lib/llm/openai";
import { RateLimiter } from "@/lib/ratelimit";
import { resolveTenant, tenantRefSchema } from "@/lib/tenant/resolve";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reportLimiter = new RateLimiter(5, 60_000); // AI reports cost tokens

const bodySchema = z.object({
  tenant: tenantRefSchema,
  days: z.union([z.literal(7), z.literal(30)]).default(30),
  report: z.boolean().default(false),
});

export async function POST(req: Request) {
  // Optional protection for real deployments: set INSIGHTS_KEY and send it as a header.
  const key = process.env.INSIGHTS_KEY;
  if (key && req.headers.get("x-insights-key") !== key) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });

  const tenant = resolveTenant(parsed.data.tenant);
  const insights = await getInsights(tenant, parsed.data.days);

  if (!parsed.data.report) return Response.json({ insights });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonymous";
  const config = getLLMConfig();
  const canUseAI = config && reportLimiter.check(ip).allowed;
  const report = canUseAI
    ? await aiReport(tenant, insights, config).catch(() => rulesReport(tenant, insights))
    : rulesReport(tenant, insights);

  return Response.json({ insights, report });
}
