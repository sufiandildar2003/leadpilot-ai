"use client";

import type { HealthReport } from "@/lib/advisor/report";
import GrowthPlanView from "./GrowthPlanView";
import MarketResearchView from "./MarketResearchView";

const scoreColor = (s: number | null) =>
  s === null ? "bg-ink-200" : s >= 70 ? "bg-signal-500" : s >= 45 ? "bg-amber-400" : "bg-red-500";
const scoreText = (s: number | null) =>
  s === null ? "text-ink-400" : s >= 70 ? "text-signal-800" : s >= 45 ? "text-amber-800" : "text-red-700";

const SOURCE_LABEL = { calculated: "calculated from your numbers", ai: "AI judgement", rules: "rule-based estimate" } as const;

export default function ReportView({
  report,
  onRegenerate,
  busy,
  onResearch,
  researchBusy,
  researchError,
  onBuildPlan,
  onTogglePlan,
  planBusy,
  planError,
}: {
  report: HealthReport;
  onRegenerate: () => void;
  busy: boolean;
  onResearch: () => void;
  researchBusy: boolean;
  researchError: string | null;
  onBuildPlan: () => void;
  onTogglePlan: (id: string) => void;
  planBusy: boolean;
  planError: string | null;
}) {
  const money = (n: number) => `${report.currency} ${n.toLocaleString()}`.trim();
  const totalLeak = report.leaks.reduce((s, l) => s + l.monthlyAmount, 0);

  return (
    <article className="space-y-5 print:space-y-4">
      {report.sample && (
        <p className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span className="font-semibold">Sample data.</span> This is a fictional bakery with made-up numbers and three months of example
          check-ins, so you can see every feature. Use &quot;Start over&quot; to analyze your own business.
        </p>
      )}
      <header className="flex flex-wrap items-start justify-between gap-4 rounded-3xl bg-ink-950 p-6 text-white print:bg-white print:text-ink-950 print:ring-1 print:ring-ink-200">
        <div className="max-w-2xl">
          <p className="font-mono text-xs text-signal-300 print:text-signal-800">Business Health Report</p>
          <h2 className="mt-1 text-2xl font-bold">{report.businessName}</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-200 print:text-ink-700">{report.summary}</p>
          <p className="mt-3 text-[11px] text-ink-400">
            {new Date(report.generatedAt).toLocaleDateString(undefined, { dateStyle: "long" })} ·{" "}
            {report.generatedBy === "ai" ? "AI + calculated scores" : "Rule-based report (add an AI key for deeper analysis)"}
          </p>
        </div>
        <div className="text-center">
          <div className="grid h-24 w-24 place-items-center rounded-full border-4 border-signal-400">
            <span className="text-3xl font-extrabold">{report.overall ?? "–"}</span>
          </div>
          <p className="mt-1 text-xs text-ink-300 print:text-ink-500">overall / 100</p>
        </div>
      </header>

      <div className="flex gap-2 print:hidden">
        <button type="button" onClick={() => window.print()} className="rounded-xl bg-ink-950 px-4 py-2 text-sm font-semibold text-white hover:bg-ink-800">
          Download PDF
        </button>
        <button type="button" onClick={onRegenerate} disabled={busy} className="rounded-xl border border-ink-200 bg-white px-4 py-2 text-sm text-ink-700 hover:border-ink-400 disabled:opacity-50">
          {busy ? "Analyzing…" : "Regenerate"}
        </button>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2">
        {report.areas.map((a) => (
          <div key={a.id} className="break-inside-avoid rounded-2xl border border-ink-200 bg-white p-4">
            <div className="flex items-baseline justify-between">
              <h3 className="font-semibold text-ink-950">{a.label}</h3>
              <span className={`text-xl font-bold ${scoreText(a.score)}`}>{a.score ?? "–"}</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-ink-100">
              <div className={`h-2 rounded-full ${scoreColor(a.score)}`} style={{ width: `${a.score ?? 0}%` }} />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-600">{a.reason}</p>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-ink-400">
              {a.score === null ? "needs more data" : `${SOURCE_LABEL[a.source]} · ${a.confidence} confidence`}
            </p>
          </div>
        ))}
      </section>

      <section className="break-inside-avoid rounded-2xl border border-ink-200 bg-white p-5">
        <h3 className="font-semibold text-ink-950">Your workflow</h3>
        <p className="text-xs text-ink-500">The highlighted step is where you are most likely losing customers.</p>
        <ol className="mt-4 flex flex-wrap items-stretch gap-2">
          {report.workflow.steps.map((step, i) => {
            const hot = report.workflow.bottleneck?.stepIndex === i;
            return (
              <li key={`${step}-${i}`} className="flex items-center gap-2">
                <div
                  className={`rounded-xl px-4 py-3 text-sm font-medium ${
                    hot ? "bg-red-50 text-red-800 ring-2 ring-red-400" : "bg-ink-50 text-ink-800 ring-1 ring-ink-200"
                  }`}
                >
                  <span className="mr-1.5 font-mono text-[10px] text-ink-400">{i + 1}</span>
                  {step || "Unnamed step"}
                  {hot && <span className="ml-2 text-xs">⚠</span>}
                </div>
                {i < report.workflow.steps.length - 1 && <span className="text-ink-300">→</span>}
              </li>
            );
          })}
        </ol>
        {report.workflow.bottleneck && (
          <p className="mt-3 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-800">{report.workflow.bottleneck.reason}</p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2 print:grid-cols-1">
        <section className="break-inside-avoid rounded-2xl border border-ink-200 bg-white p-5">
          <h3 className="font-semibold text-ink-950">✅ What you&apos;re doing well</h3>
          <ul className="mt-3 space-y-3">
            {report.strengths.map((s, i) => (
              <li key={i} className="text-sm">
                <p className="font-medium text-ink-900">{s.title}</p>
                <p className="text-ink-600">{s.evidence}</p>
              </li>
            ))}
            {!report.strengths.length && <li className="text-sm text-ink-400">Add more details to find your strengths.</li>}
          </ul>
        </section>

        <section className="break-inside-avoid rounded-2xl border border-ink-200 bg-white p-5">
          <h3 className="font-semibold text-ink-950">⚠ Mistakes costing you customers or money</h3>
          <ul className="mt-3 space-y-3">
            {report.mistakes.map((m, i) => (
              <li key={i} className="rounded-xl border border-ink-100 p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium text-ink-900">{m.title}</p>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] uppercase ${
                      m.impact === "high" ? "bg-red-100 text-red-800" : m.impact === "medium" ? "bg-amber-100 text-amber-900" : "bg-ink-100 text-ink-600"
                    }`}
                  >
                    {m.impact} impact
                  </span>
                </div>
                <p className="mt-1 text-ink-600">{m.evidence}</p>
                <p className="mt-1.5 text-ink-900">
                  <span className="font-medium text-signal-800">Fix: </span>
                  {m.fix}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="break-inside-avoid rounded-2xl border border-signal-300 bg-signal-50/60 p-5">
        <h3 className="font-semibold text-ink-950">💰 Money left on the table</h3>
        {report.leaks.length === 0 ? (
          <p className="mt-2 text-sm text-ink-500">
            Add enquiries, sales, average order value and repeat rate to estimate this.
          </p>
        ) : (
          <>
            <p className="mt-1 text-sm text-ink-600">
              Fixing these could add roughly <strong className="text-ink-950">{money(totalLeak)} per month</strong>. These are estimates,
              so check the assumptions below.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {report.leaks.map((l) => (
                <div key={l.title} className="rounded-xl bg-white p-4 ring-1 ring-signal-300/60">
                  <p className="text-sm font-medium text-ink-900">{l.title}</p>
                  <p className="mt-1 text-2xl font-bold text-signal-800">+{money(l.monthlyAmount)}</p>
                  <p className="text-[11px] text-ink-400">per month</p>
                  <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-ink-600">
                    {l.assumptions.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <MarketResearchView research={report.research} onRun={onResearch} busy={researchBusy} error={researchError} />

      <GrowthPlanView
        plan={report.plan}
        reportDate={report.generatedAt}
        currency={report.currency}
        onBuild={onBuildPlan}
        onToggle={onTogglePlan}
        busy={planBusy}
        error={planError}
      />

      {report.metrics.missing.length > 0 && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Missing data lowers accuracy: {report.metrics.missing.join(", ")}. Add these to your profile and regenerate.
        </p>
      )}

      <p className="text-[11px] text-ink-400">
        This is AI business guidance based only on the information you provided. It is not legal, tax or financial advice.
      </p>
    </article>
  );
}
