import { compareCheckIns, formatValue, monthLabel, TRACKED, type CheckIn } from "../checkins";
import type { HealthReport } from "../report";
import type { BusinessProfile } from "../types";

const MAX_CONTEXT_CHARS = 14_000;

const val = (v: string) => v.trim() || "not given";

/**
 * Turns everything the advisor knows into a compact, labelled brief for the
 * model. Research sources keep their [S#] ids so answers can cite them.
 */
export function buildAdvisorContext(profile: BusinessProfile, report: HealthReport, checkIns: CheckIn[] = []): string {
  const p = profile;
  const cur = report.currency;
  const parts: string[] = [];

  parts.push(
    [
      "## Business profile",
      `Name: ${val(p.basics.businessName)} | Industry: ${val(p.basics.industry)} | Location: ${val(p.basics.location)}`,
      `Years: ${val(p.basics.yearsInBusiness)} | Team: ${val(p.basics.teamSize)} | Model: ${val(p.basics.model)}`,
      `Sells: ${val(p.offer.products)} | Prices: ${val(p.offer.priceRange)} | Best seller: ${val(p.offer.bestSeller)}`,
      `Why customers choose them: ${val(p.offer.uniqueValue)}`,
      `Target customers: ${val(p.customers.target)} | Channels: ${p.customers.channels.join(", ") || "not given"}`,
      `Customer complaints: ${val(p.customers.complaints)}`,
      `Workflow: ${p.workflow.steps.filter((s) => s.name.trim()).map((s) => `${s.name}: ${s.howItWorks.trim() || "(not described)"}`).join(" → ")}`,
      `Tools: ${val(p.workflow.tools)}`,
      `Marketing: ${p.marketing.filter((m) => m.channel.trim()).map((m) => `${m.channel} (spend ${val(m.monthlySpend)}, result ${val(m.result)})`).join("; ") || "not given"}`,
      `Competitors listed: ${p.competitors.filter((c) => c.name.trim()).map((c) => `${c.name}${c.betterAt ? ` (better at: ${c.betterAt})` : ""}`).join("; ") || "none"}`,
      `12-month goal: ${val(p.goals.goal12Months)} | Biggest problems: ${val(p.goals.biggestProblems)} | Already tried: ${val(p.goals.alreadyTried)}`,
      ...p.followUps.map((f) => `Q: ${f.question} A: ${f.answer}`),
    ].join("\n"),
  );

  parts.push(
    [
      `## Health Report (${report.generatedAt.slice(0, 10)})`,
      `Summary: ${report.summary}`,
      `Overall score: ${report.overall ?? "not enough data"}/100`,
      ...report.areas.map((a) => `- ${a.label}: ${a.score ?? "–"}/100 (${a.source}). ${a.reason}`),
      "Strengths:",
      ...report.strengths.map((s) => `- ${s.title}: ${s.evidence}`),
      "Mistakes:",
      ...report.mistakes.map((m) => `- [${m.impact}] ${m.title}: ${m.evidence} Fix: ${m.fix}`),
      report.workflow.bottleneck ? `Bottleneck: ${report.workflow.steps[report.workflow.bottleneck.stepIndex]} — ${report.workflow.bottleneck.reason}` : "",
      "Money left on the table (estimates):",
      ...report.leaks.map((l) => `- ${l.title}: about ${cur} ${l.monthlyAmount.toLocaleString("en")}/month. Assumes: ${l.assumptions.join("; ")}`),
    ]
      .filter(Boolean)
      .join("\n"),
  );

  if (report.plan) {
    parts.push(
      [
        "## Growth plan",
        ...report.plan.actions.map((a) => `- [${a.done ? "done" : "to do"}] Day ${a.phase === 30 ? "1-30" : a.phase === 60 ? "31-60" : "61-90"}: ${a.title}`),
      ].join("\n"),
    );
  }

  const months = checkIns.slice(-6);
  if (months.length) {
    const rows = months.map(
      (h) =>
        `- ${monthLabel(h.month)}${h.baseline ? " (start)" : ""}: score ${h.overall ?? "–"}; ` +
        TRACKED.map((t) => `${t.label} ${h.metrics[t.key] === null ? "–" : formatValue(h.metrics[t.key]!, t.format, cur)}`).join(", ") +
        (h.input.whatChanged ? `. Owner note: ${h.input.whatChanged.slice(0, 200)}` : ""),
    );
    const last = months.at(-1)!, prev = months.at(-2);
    const changes = prev ? compareCheckIns(prev, last, cur).map((c) => `- ${c.text} (${c.good ? "better" : "worse"})`) : [];
    parts.push(["## Monthly check-ins", ...rows, ...(changes.length ? ["Latest changes:", ...changes] : [])].join("\n"));
  }

  const r = report.research;
  if (r) {
    parts.push(
      [
        `## Market research (${r.generatedAt.slice(0, 10)})`,
        ...r.competitors.map((c) => `- Competitor ${c.name}: ${c.whatTheyDo} Better at: ${c.doBetter} [${c.citations.join("][")}]`),
        r.localLandscape ? `- Local market: ${r.localLandscape.text} [${r.localLandscape.citations.join("][")}]` : "",
        ...r.trends.map((t) => `- Trend: ${t.trend}. ${t.whyItMatters} [${t.citations.join("][")}]`),
        ...r.bestPractices.map((b) => `- Best practice: ${b.practice}. ${b.howToApply} [${b.citations.join("][")}]`),
        "Sources:",
        ...r.sources.map((s) => `[${s.id}] ${s.title} — ${s.url}${r.generatedBy === "sources" ? `: ${s.excerpt.slice(0, 300)}` : ""}`),
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }

  const text = parts.join("\n\n");
  return text.length > MAX_CONTEXT_CHARS ? `${text.slice(0, MAX_CONTEXT_CHARS)}\n[context truncated]` : text;
}
