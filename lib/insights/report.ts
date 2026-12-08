import { completeChat, type LLMConfig } from "../llm/openai";
import type { Tenant } from "../tenant/types";
import type { Insights } from "./types";

export type TrendReport = {
  summary: string[];
  actions: string[];
  faqDrafts: Array<{ question: string; draftAnswer: string }>;
  generatedBy: "ai" | "rules";
};

const pct = (n: number) => `${Math.round(n * 100)}%`;

/** Rule-based report: always available, even with no LLM configured. */
export function rulesReport(tenant: Tenant, insights: Insights): TrendReport {
  const { totals, rising, gaps, freshness } = insights;
  const summary: string[] = [];
  const actions: string[] = [];

  const change = totals.previousQuestions
    ? (totals.questions - totals.previousQuestions) / totals.previousQuestions
    : null;
  summary.push(
    `${totals.questions} questions in the last ${insights.period.days} days` +
      (change === null ? "." : ` (${change >= 0 ? "+" : ""}${pct(change)} vs the previous period).`),
  );
  summary.push(`${pct(totals.answerRate)} answered from your knowledge base; ${pct(totals.leadRate)} became leads.`);
  if (rising[0]) {
    summary.push(
      `Fastest-growing topic: "${rising[0].term}" (${rising[0].previous} → ${rising[0].current} questions, ${rising[0].growth}×).`,
    );
  }

  for (const gap of gaps.slice(0, 3)) {
    actions.push(
      `${gap.rising ? "Urgent: " : ""}add information about "${gap.topic}" to the knowledge base (${gap.count} unanswered questions${gap.rising ? ", and growing" : ""}).`,
    );
  }
  if (rising.some((r) => !gaps.find((g) => g.topic === r.term))) {
    const r = rising.find((t) => !gaps.find((g) => g.topic === t.term))!;
    actions.push(`Demand for "${r.term}" is rising. Consider promoting it on your website or creating an offer around it.`);
  }
  if (freshness.stale) {
    actions.push(`Your knowledge base was last reviewed ${freshness.ageDays} days ago. Review prices and policies.`);
  }
  if (!actions.length) actions.push("No urgent gaps. Keep your knowledge base updated as you add services.");

  return { summary, actions, faqDrafts: [], generatedBy: "rules" };
}

/**
 * AI report: asks the LLM to interpret the trends like a business analyst and
 * draft FAQ answers for knowledge gaps. Drafts mark unknown facts as
 * [CONFIRM: ...] so nothing invented reaches customers unreviewed.
 */
export async function aiReport(tenant: Tenant, insights: Insights, config: LLMConfig): Promise<TrendReport> {
  const fallback = rulesReport(tenant, insights);
  const facts = {
    business: `${tenant.name} (${tenant.industry})`,
    period: insights.period,
    totals: insights.totals,
    risingTopics: insights.rising,
    decliningTopics: insights.declining,
    knowledgeGaps: insights.gaps,
    knowledgeAgeDays: insights.freshness.ageDays,
  };

  const raw = await completeChat(config, [
    {
      role: "system",
      content:
        "You are a business analyst. Interpret website-assistant analytics for a small business owner. " +
        "Be concrete, use the numbers, and focus on what is changing and what to do next. " +
        'Respond with ONLY a JSON object: {"summary": string[3-5], "actions": string[3-5], "faqDrafts": [{"question": string, "draftAnswer": string}]}. ' +
        "Write one FAQ draft per knowledge gap (max 4). You do not know this business's real policies, prices or capabilities: " +
        'write each draftAnswer as a template and mark every fact the owner must supply as [CONFIRM: ...]. Never invent facts.',
    },
    { role: "user", content: JSON.stringify(facts) },
  ]);

  try {
    const json = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1)) as Partial<TrendReport>;
    const strings = (v: unknown) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === "string").slice(0, 6) : []);
    const drafts = Array.isArray(json.faqDrafts)
      ? json.faqDrafts
          .filter((d) => d && typeof d.question === "string" && typeof d.draftAnswer === "string")
          .slice(0, 4)
      : [];
    const summary = strings(json.summary);
    const actions = strings(json.actions);
    if (!summary.length || !actions.length) return fallback;
    return { summary, actions, faqDrafts: drafts, generatedBy: "ai" };
  } catch {
    return fallback;
  }
}
