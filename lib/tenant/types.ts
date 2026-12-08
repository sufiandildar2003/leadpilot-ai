export type KnowledgeDoc = {
  id: string;
  title: string;
  /** Markdown-ish text. "## Heading" lines split it into topics. */
  body: string;
  /** ISO date the content was last reviewed. Falls back to the tenant's updatedAt. */
  updatedAt?: string;
};

/** Everything LeadPilot needs to act as one business's assistant. */
export type Tenant = {
  id: string;
  name: string;
  industry: string;
  tagline: string;
  assistantName: string;
  /** What a converted visitor does, e.g. "book a free consultation". */
  leadGoal: string;
  greeting: string;
  suggestions: string[];
  docs: KnowledgeDoc[];
  /** True for the demo businesses that ship with the app. */
  fictional: boolean;
  /** ISO date the knowledge base was last reviewed (used for freshness warnings). */
  updatedAt: string;
};

/** The parts of a tenant the browser needs to render the chat. */
export type TenantSummary = Pick<
  Tenant,
  "id" | "name" | "industry" | "tagline" | "assistantName" | "leadGoal" | "greeting" | "suggestions" | "fictional" | "updatedAt"
>;

export function summarize(t: Tenant): TenantSummary {
  const { docs: _docs, ...summary } = t;
  return summary;
}
