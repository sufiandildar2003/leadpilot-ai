import type { LeadTier } from "../leads/types";

/**
 * One visitor question, stored for analytics. Versioned (`v`) so future
 * releases can migrate old data instead of losing it.
 */
export type ConversationEvent = {
  v: 1;
  ts: number;
  tenantId: string;
  /** PII-redacted question, max 300 chars. */
  question: string;
  keywords: string[];
  /** True if the knowledge base had a relevant section for the question. */
  answered: boolean;
  lead?: LeadTier;
  mode: "live" | "demo";
  /** True for generated sample data shown on demo businesses. */
  sample?: boolean;
};

export type TopicCount = { term: string; count: number };

export type TrendingTopic = {
  term: string;
  current: number;
  previous: number;
  /** current / previous, smoothed (+1) so new topics don't divide by zero. */
  growth: number;
};

export type KnowledgeGap = {
  topic: string;
  count: number;
  examples: string[];
  /** Gap topic is also rising: the most urgent thing to fix. */
  rising: boolean;
};

export type Insights = {
  tenantId: string;
  period: { days: number; from: string; to: string };
  sample: boolean;
  totals: {
    questions: number;
    previousQuestions: number;
    leads: number;
    leadRate: number;
    answerRate: number;
    previousAnswerRate: number | null;
  };
  daily: Array<{ date: string; questions: number; unanswered: number; leads: number }>;
  topTopics: TopicCount[];
  rising: TrendingTopic[];
  declining: TrendingTopic[];
  gaps: KnowledgeGap[];
  freshness: { updatedAt: string; ageDays: number; stale: boolean };
};
