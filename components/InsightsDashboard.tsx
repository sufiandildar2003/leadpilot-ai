"use client";

import { useCallback, useEffect, useState } from "react";
import { customRef, loadCustomBusiness, type CustomBusiness } from "@/lib/client/tenant";
import type { TrendReport } from "@/lib/insights/report";
import type { Insights } from "@/lib/insights/types";
import type { TenantRef } from "@/lib/tenant/resolve";
import type { TenantSummary } from "@/lib/tenant/types";

const pct = (n: number) => `${Math.round(n * 100)}%`;

export default function InsightsDashboard({ presets }: { presets: TenantSummary[] }) {
  const [custom, setCustom] = useState<CustomBusiness | null>(null);
  const [selected, setSelected] = useState(presets[0].id);
  const [days, setDays] = useState<7 | 30>(30);
  const [data, setData] = useState<Insights | null>(null);
  const [report, setReport] = useState<TrendReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setCustom(loadCustomBusiness()), []);

  const tenantRef = useCallback((): TenantRef => {
    if (selected === "custom" && custom) return customRef(custom);
    return { type: "preset", id: selected };
  }, [selected, custom]);

  const load = useCallback(
    async (withReport: boolean) => {
      withReport ? setReportLoading(true) : setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/insights", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            // When INSIGHTS_KEY is set on the server, open the dashboard as /insights?key=YOUR_KEY
            "x-insights-key": new URLSearchParams(window.location.search).get("key") ?? "",
          },
          body: JSON.stringify({ tenant: tenantRef(), days, report: withReport }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load insights");
        setData(json.insights);
        if (withReport) setReport(json.report);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
        setReportLoading(false);
      }
    },
    [tenantRef, days],
  );

  useEffect(() => {
    setReport(null);
    void load(false);
  }, [load]);

  const maxDaily = Math.max(1, ...(data?.daily.map((d) => d.questions) ?? [1]));
  const maxTopic = Math.max(1, ...(data?.topTopics.map((t) => t.count) ?? [1]));
  const change =
    data && data.totals.previousQuestions
      ? (data.totals.questions - data.totals.previousQuestions) / data.totals.previousQuestions
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          aria-label="Business"
          className="rounded-xl border border-ink-200 bg-white px-3 py-2 text-sm"
        >
          {presets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.industry})
            </option>
          ))}
          {custom && <option value="custom">{custom.name} (your business)</option>}
        </select>
        <div className="flex rounded-xl border border-ink-200 bg-white p-1 text-sm">
          {([7, 30] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`rounded-lg px-3 py-1 ${days === d ? "bg-ink-950 text-white" : "text-ink-700"}`}
            >
              {d} days
            </button>
          ))}
        </div>
        {data?.sample && (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs text-amber-900">
            Showing sample data for this demo business. Real conversations are added as people chat.
          </span>
        )}
        {loading && <span className="text-xs text-ink-400">Loading…</span>}
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}

      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi
              label="Questions"
              value={String(data.totals.questions)}
              hint={change === null ? "no earlier data" : `${change >= 0 ? "▲" : "▼"} ${pct(Math.abs(change))} vs previous ${days} days`}
            />
            <Kpi
              label="Answered from knowledge"
              value={pct(data.totals.answerRate)}
              hint={data.totals.previousAnswerRate === null ? "" : `was ${pct(data.totals.previousAnswerRate)}`}
            />
            <Kpi label="Leads captured" value={String(data.totals.leads)} hint={`${pct(data.totals.leadRate)} of questions`} />
            <Kpi
              label="Knowledge freshness"
              value={`${data.freshness.ageDays} days`}
              hint={data.freshness.stale ? "⚠ review prices & policies" : `reviewed ${data.freshness.updatedAt}`}
              warn={data.freshness.stale}
            />
          </div>

          <Card title="Daily questions" subtitle="Dark = answered · light = not answered">
            {data.totals.questions === 0 ? (
              <Empty text="No conversations yet in this period. Chat with the assistant to start collecting insights." />
            ) : (
              <div className="flex h-36 items-end gap-[3px]">
                {data.daily.map((d) => (
                  <div
                    key={d.date}
                    title={`${d.date}: ${d.questions} questions, ${d.unanswered} unanswered, ${d.leads} leads`}
                    className="flex flex-1 flex-col justify-end"
                  >
                    <div className="rounded-t-sm bg-signal-300" style={{ height: `${(d.unanswered / maxDaily) * 128}px` }} />
                    <div className="bg-ink-800" style={{ height: `${((d.questions - d.unanswered) / maxDaily) * 128}px` }} />
                  </div>
                ))}
              </div>
            )}
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="📈 Rising topics" subtitle="Growing faster than the previous period: where demand is heading">
              {data.rising.length === 0 ? (
                <Empty text="No clearly rising topics yet." />
              ) : (
                <ul className="space-y-2">
                  {data.rising.map((t) => (
                    <li key={t.term} className="flex items-center justify-between text-sm">
                      <span className="font-medium text-ink-900">{t.term}</span>
                      <span className="font-mono text-xs text-ink-500">
                        {t.previous} → {t.current} <span className="ml-2 rounded bg-signal-100 px-1.5 py-0.5 text-signal-800">{t.growth}×</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {data.declining.length > 0 && (
                <p className="mt-4 text-xs text-ink-400">
                  Cooling down: {data.declining.map((t) => `${t.term} (${t.previous} → ${t.current})`).join(", ")}
                </p>
              )}
            </Card>

            <Card title="🕳 Knowledge gaps" subtitle="Questions the assistant couldn't answer. Add these to the knowledge base.">
              {data.gaps.length === 0 ? (
                <Empty text="No repeated unanswered questions. Nice." />
              ) : (
                <ul className="space-y-3">
                  {data.gaps.map((g) => (
                    <li key={g.topic} className="rounded-xl border border-ink-100 p-3">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-ink-900">{g.topic}</span>
                        <span className="flex items-center gap-2 text-xs">
                          {g.rising && <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-800">rising</span>}
                          <span className="font-mono text-ink-500">{g.count}×</span>
                        </span>
                      </div>
                      <ul className="mt-1.5 space-y-0.5 text-xs text-ink-500">
                        {g.examples.map((q) => (
                          <li key={q}>“{q}”</li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <Card title="Most asked about">
            {data.topTopics.length === 0 ? (
              <Empty text="Nothing yet." />
            ) : (
              <ul className="space-y-1.5">
                {data.topTopics.map((t) => (
                  <li key={t.term} className="grid grid-cols-[140px_1fr_40px] items-center gap-3 text-sm">
                    <span className="truncate text-ink-700">{t.term}</span>
                    <span className="h-2 rounded-full bg-ink-100">
                      <span className="block h-2 rounded-full bg-ink-800" style={{ width: `${(t.count / maxTopic) * 100}%` }} />
                    </span>
                    <span className="text-right font-mono text-xs text-ink-500">{t.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            title="🧠 Trend report"
            subtitle="An analysis of what's changing and what to do next, with draft answers for knowledge gaps"
            action={
              <button
                type="button"
                onClick={() => void load(true)}
                disabled={reportLoading || data.totals.questions === 0}
                className="rounded-xl bg-ink-950 px-4 py-2 text-sm font-semibold text-white hover:bg-ink-800 disabled:opacity-40"
              >
                {reportLoading ? "Analyzing…" : report ? "Regenerate" : "Generate report"}
              </button>
            }
          >
            {!report ? (
              <Empty text="Generate a report to get a plain-language summary and recommended actions." />
            ) : (
              <div className="space-y-5 text-sm">
                <p className="font-mono text-[11px] uppercase tracking-wider text-ink-400">
                  {report.generatedBy === "ai" ? "Written by AI from your analytics" : "Rule-based report (add an LLM key for AI reports)"}
                </p>
                <section>
                  <h4 className="font-semibold text-ink-900">What&apos;s happening</h4>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-ink-700">
                    {report.summary.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </section>
                <section>
                  <h4 className="font-semibold text-ink-900">Recommended actions</h4>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-ink-700">
                    {report.actions.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ol>
                </section>
                {report.faqDrafts.length > 0 && (
                  <section>
                    <h4 className="font-semibold text-ink-900">Draft answers for knowledge gaps</h4>
                    <p className="text-xs text-ink-400">Replace every [CONFIRM: …] with real details before adding to your knowledge base.</p>
                    <div className="mt-2 space-y-2">
                      {report.faqDrafts.map((f) => (
                        <div key={f.question} className="rounded-xl bg-ink-50 p-3">
                          <p className="font-medium text-ink-900">{f.question}</p>
                          <p className="mt-1 whitespace-pre-wrap text-ink-700">{highlightConfirm(f.draftAnswer)}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function highlightConfirm(text: string) {
  return text.split(/(\[CONFIRM:[^\]]*\])/g).map((part, i) =>
    part.startsWith("[CONFIRM") ? (
      <mark key={i} className="rounded bg-amber-100 px-1 text-amber-900">
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

function Kpi({ label, value, hint, warn }: { label: string; value: string; hint: string; warn?: boolean }) {
  return (
    <div className={`rounded-2xl border bg-white p-4 ${warn ? "border-amber-300" : "border-ink-200"}`}>
      <p className="text-xs text-ink-500">{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight text-ink-950">{value}</p>
      <p className={`mt-0.5 text-xs ${warn ? "text-amber-800" : "text-ink-400"}`}>{hint}</p>
    </div>
  );
}

function Card({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-ink-200 bg-white p-5">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h3 className="font-semibold text-ink-950">{title}</h3>
          {subtitle && <p className="text-xs text-ink-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-xl bg-ink-50 px-4 py-6 text-center text-sm text-ink-400">{text}</p>;
}
