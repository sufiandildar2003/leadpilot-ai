import type { Tenant } from "./types";

/** What a business owner fills in on the "Your business" form (validated in ./schema). */
export type CustomTenantInput = { name: string; industry: string; leadGoal: string; knowledge: string };

/** Small, stable string hash so the same pasted content maps to the same tenant id. */
export function hashString(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function customTenantId(input: CustomTenantInput): string {
  const slug = input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30);
  return `custom-${slug || "business"}-${hashString(input.name + input.knowledge)}`;
}

export function buildCustomTenant(input: CustomTenantInput, now: Date = new Date()): Tenant {
  return {
    id: customTenantId(input),
    name: input.name,
    industry: input.industry,
    tagline: input.industry,
    assistantName: `${input.name} Assistant`,
    leadGoal: input.leadGoal,
    greeting: `Hi! I'm the assistant for ${input.name}. Ask me anything about us, or I can help you ${input.leadGoal}.`,
    suggestions: [],
    fictional: false,
    updatedAt: now.toISOString().slice(0, 10),
    docs: [{ id: "content", title: input.name, body: input.knowledge }],
  };
}
