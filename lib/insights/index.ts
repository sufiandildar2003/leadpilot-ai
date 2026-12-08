import type { Tenant } from "../tenant/types";
import { analyze } from "./analyze";
import { generateSampleEvents, hasSampleData } from "./sample";
import { getStore } from "./store";
import type { Insights } from "./types";

const MIN_REAL_EVENTS = 20;

/** Loads a business's events (plus sample data for demo businesses) and analyzes them. */
export async function getInsights(
  tenant: Tenant,
  days: number,
  env: Record<string, string | undefined> = process.env,
): Promise<Insights> {
  const now = new Date();
  let events = await getStore(env).list(tenant.id);

  const sampleAllowed = env.INSIGHTS_SAMPLE_DATA !== "false";
  if (sampleAllowed && hasSampleData(tenant.id) && events.length < MIN_REAL_EVENTS) {
    events = [...generateSampleEvents(tenant.id, now), ...events];
  }

  return analyze(events, { tenantId: tenant.id, days, knowledgeUpdatedAt: tenant.updatedAt, now });
}

export { aiReport, rulesReport } from "./report";
export type { Insights } from "./types";
