import type { ConversationEvent, Insights, KnowledgeGap, TopicCount, TrendingTopic } from "./types";

const DAY = 86_400_000;
/** Price words appear in every business's questions, so they are not trends on their own. */
const NOT_A_TREND = new Set(["cost", "price", "pricing", "charge", "fee", "much"]);
export const STALE_AFTER_DAYS = 180;

function countTerms(events: ConversationEvent[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const e of events) for (const k of e.keywords) counts.set(k, (counts.get(k) ?? 0) + 1);
  return counts;
}

const round = (n: number, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;

/**
 * Turns raw conversation events into business insights by comparing the
 * current period with the one before it:
 *  - rising / declining topics (what customers care about more or less),
 *  - knowledge gaps (questions the assistant could not answer),
 *  - lead and answer rates, daily volume, knowledge freshness.
 */
export function analyze(
  events: ConversationEvent[],
  opts: { tenantId: string; days: number; knowledgeUpdatedAt: string; now?: Date },
): Insights {
  const now = (opts.now ?? new Date()).getTime();
  const start = now - opts.days * DAY;
  const prevStart = start - opts.days * DAY;

  const tenantEvents = events.filter((e) => e.tenantId === opts.tenantId);
  const current = tenantEvents.filter((e) => e.ts > start && e.ts <= now);
  const previous = tenantEvents.filter((e) => e.ts > prevStart && e.ts <= start);

  const leads = current.filter((e) => e.lead).length;
  const answered = current.filter((e) => e.answered).length;
  const prevAnswered = previous.filter((e) => e.answered).length;

  // Daily series for the current period.
  const daily: Insights["daily"] = [];
  for (let d = opts.days - 1; d >= 0; d--) {
    const dayEnd = now - d * DAY;
    const dayStart = dayEnd - DAY;
    const inDay = current.filter((e) => e.ts > dayStart && e.ts <= dayEnd);
    daily.push({
      date: new Date(dayEnd).toISOString().slice(0, 10),
      questions: inDay.length,
      unanswered: inDay.filter((e) => !e.answered).length,
      leads: inDay.filter((e) => e.lead).length,
    });
  }

  const curCounts = countTerms(current);
  const prevCounts = countTerms(previous);

  const topTopics: TopicCount[] = [...curCounts]
    .map(([term, count]) => ({ term, count }))
    .sort((a, b) => b.count - a.count || a.term.localeCompare(b.term))
    .slice(0, 10);

  const trends: TrendingTopic[] = [...new Set([...curCounts.keys(), ...prevCounts.keys()])].map((term) => {
    const c = curCounts.get(term) ?? 0;
    const p = prevCounts.get(term) ?? 0;
    return { term, current: c, previous: p, growth: round((c + 1) / (p + 1)) };
  });

  const rising = dedupeCooccurring(
    trends
      .filter((t) => t.current >= 3 && t.growth >= 1.5 && !NOT_A_TREND.has(t.term))
      .sort(
        (a, b) =>
          b.growth * Math.log2(b.current + 1) - a.growth * Math.log2(a.current + 1) ||
          b.current + b.previous - (a.current + a.previous) ||
          a.term.localeCompare(b.term),
      ),
    current,
  ).slice(0, 8);
  const declining = trends
    .filter((t) => t.previous >= 3 && t.growth <= 0.6)
    .sort((a, b) => a.growth - b.growth)
    .slice(0, 5);

  const gaps = findGaps(current, new Set(rising.map((r) => r.term)));

  const updated = new Date(opts.knowledgeUpdatedAt).getTime();
  const ageDays = Number.isFinite(updated) ? Math.max(0, Math.floor((now - updated) / DAY)) : 0;

  return {
    tenantId: opts.tenantId,
    period: {
      days: opts.days,
      from: new Date(start).toISOString().slice(0, 10),
      to: new Date(now).toISOString().slice(0, 10),
    },
    sample: current.some((e) => e.sample),
    totals: {
      questions: current.length,
      previousQuestions: previous.length,
      leads,
      leadRate: current.length ? round(leads / current.length, 3) : 0,
      answerRate: current.length ? round(answered / current.length, 3) : 0,
      previousAnswerRate: previous.length ? round(prevAnswered / previous.length, 3) : null,
    },
    daily,
    topTopics,
    rising,
    declining,
    gaps,
    freshness: { updatedAt: opts.knowledgeUpdatedAt, ageDays, stale: ageDays > STALE_AFTER_DAYS },
  };
}

/**
 * Words that appear in the same questions describe the same topic
 * ("telehealth" + "remote" + "monitoring"). Keep only the best-ranked one.
 */
function dedupeCooccurring(ranked: TrendingTopic[], events: ConversationEvent[]): TrendingTopic[] {
  const eventsWith = (term: string) => new Set(events.filter((e) => e.keywords.includes(term)).map((e) => e));
  const kept: Array<{ topic: TrendingTopic; set: Set<ConversationEvent> }> = [];
  for (const topic of ranked) {
    const set = eventsWith(topic.term);
    const match = kept.find(({ set: other }) => {
      let shared = 0;
      for (const e of set) if (other.has(e)) shared++;
      return shared / Math.max(1, Math.min(set.size, other.size)) >= 0.8;
    });
    if (!match) kept.push({ topic, set });
    // Same topic: label it with the word that covers more questions ("sedation" over "anxious").
    else if (set.size > match.set.size) Object.assign(match, { topic, set });
  }
  return kept.map((k) => k.topic);
}

/**
 * Groups unanswered questions by their most common keyword, so
 * "Do you bill telehealth?" and "telehealth visits?" become one gap.
 */
function findGaps(current: ConversationEvent[], risingTerms: Set<string>): KnowledgeGap[] {
  const unanswered = current.filter((e) => !e.answered && e.keywords.length);
  const freq = countTerms(unanswered);
  const groups = new Map<string, ConversationEvent[]>();

  for (const e of unanswered) {
    const key = [...e.keywords].sort((a, b) => (freq.get(b) ?? 0) - (freq.get(a) ?? 0) || a.localeCompare(b))[0];
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }

  return [...groups]
    .map(([topic, list]) => ({
      topic,
      count: list.length,
      examples: [...new Set(list.map((e) => e.question))].slice(0, 3),
      rising: risingTerms.has(topic),
    }))
    .filter((g) => g.count >= 2)
    .sort((a, b) => Number(b.rising) - Number(a.rising) || b.count - a.count)
    .slice(0, 6);
}
