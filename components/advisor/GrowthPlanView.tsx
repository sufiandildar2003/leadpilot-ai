"use client";

import { useState } from "react";
import { planProgress, type GrowthPlan, type Level, type PlanAction } from "@/lib/advisor/plan";

const PHASE_TITLE = { 30: "Days 1–30 · Quick wins", 60: "Days 31–60 · Build systems", 90: "Days 61–90 · Grow what works" } as const;
const LEVEL_STYLE: Record<Level, string> = {
  low: "bg-signal-50 text-signal-800",
  medium: "bg-amber-50 text-amber-800",
  high: "bg-red-50 text-red-700",
};

function Pill({ label, level }: { label: string; level: Level }) {
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${LEVEL_STYLE[level]}`}>{`${label}: ${level}`}</span>;
}

function ActionCard({
  action,
  money,
  onToggle,
}: {
  action: PlanAction;
  money: (n: number) => string;
  onToggle: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!action.template) return;
    try {
      await navigator.clipboard.writeText(action.template);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <li className={`rounded-xl border p-4 print:break-inside-avoid ${action.done ? "border-signal-200 bg-signal-50/40" : "border-ink-100"}`}>
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={!!action.done}
          onChange={onToggle}
          aria-label={`Mark "${action.title}" as done`}
          className="mt-1 h-4 w-4 shrink-0 accent-signal-600"
        />
        <div className="min-w-0 flex-1">
          <p className={`font-semibold ${action.done ? "text-ink-400 line-through" : ""}`}>{action.title}</p>
          <p className="mt-1 text-sm text-ink-700">{action.why}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Pill label="Effort" level={action.effort} />
            <Pill label="Cost" level={action.cost} />
            {action.impact ? (
              <span className="rounded-full bg-ink-900 px-2 py-0.5 text-[11px] font-medium text-white print:bg-transparent print:text-ink-900">
                Helps recover up to {money(action.impact.monthlyAmount)}/month
              </span>
            ) : (
              <span className="rounded-full bg-ink-50 px-2 py-0.5 text-[11px] text-ink-500">{action.impactNote}</span>
            )}
          </div>
          <p className="mt-2 text-[11px] text-ink-500">Fixes: {action.reasons.map((r) => r.label).join(" · ")}</p>
          {action.done && action.doneAt && (
            <p className="mt-1 text-[11px] text-signal-800">Done {new Date(action.doneAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</p>
          )}

          <button onClick={() => setOpen((o) => !o)} className="mt-2 text-xs font-semibold text-signal-700 print:hidden">
            {open ? "Hide steps" : `Show ${action.steps.length} steps${action.template ? " + template" : ""}`}
          </button>
          <div className={`${open ? "block" : "hidden"} print:block`}>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink-700">
              {action.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            {action.template && (
              <div className="mt-3 rounded-lg bg-ink-50 p-3 print:bg-transparent print:ring-1 print:ring-ink-200">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">Template</p>
                  <button onClick={() => void copy()} className="text-xs font-semibold text-signal-700 print:hidden">
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm text-ink-800">{action.template}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

export default function GrowthPlanView({
  plan,
  reportDate,
  currency,
  onBuild,
  onToggle,
  busy,
  error,
}: {
  plan?: GrowthPlan;
  reportDate: string;
  currency: string;
  onBuild: () => void;
  onToggle: (id: string) => void;
  busy: boolean;
  error: string | null;
}) {
  const money = (n: number) => `${currency} ${n.toLocaleString()}`.trim();
  const progress = plan ? planProgress(plan) : null;
  const outdated = plan && plan.basedOn !== reportDate;

  return (
    <section className="rounded-2xl border border-ink-100 bg-white p-6 print:break-before-page print:border-ink-300">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Your 90-day growth plan</h3>
          <p className="mt-1 max-w-xl text-xs text-ink-500">
            Actions built from the mistakes, money leaks{plan?.actions.some((a) => a.reasons.some((r) => /^S\d+$/.test(r.ref))) ? " and market research" : ""} in this
            report. Tick them off as you go. Progress is saved in this browser.
          </p>
        </div>
        <button
          onClick={onBuild}
          disabled={busy}
          className="rounded-full bg-signal-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 print:hidden"
        >
          {busy ? "Building plan…" : plan ? "Rebuild plan" : "Build my growth plan"}
        </button>
      </div>

      {error && <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{error}</p>}
      {outdated && (
        <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-900 print:hidden">
          The report changed since this plan was built. Rebuild it to match. Actions you already ticked stay ticked.
        </p>
      )}

      {plan && progress && (
        <div className="mt-5 space-y-6">
          {plan.goal && (
            <p className="text-sm">
              <span className="font-semibold">Your 12-month goal: </span>
              {plan.goal}
            </p>
          )}
          <div>
            <div className="flex justify-between text-xs text-ink-500">
              <span>
                {progress.done} of {progress.total} actions done
              </span>
              <span>{progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%</span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-ink-100">
              <div className="h-full rounded-full bg-signal-500 transition-all" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
            </div>
          </div>

          {([30, 60, 90] as const)
            .filter((p) => progress.byPhase[p].total)
            .map((phase) => (
              <div key={phase}>
                <h4 className="flex items-baseline justify-between text-sm font-semibold">
                  {PHASE_TITLE[phase]}
                  <span className="text-xs font-normal text-ink-400">
                    {progress.byPhase[phase].done}/{progress.byPhase[phase].total}
                  </span>
                </h4>
                <ul className="mt-2 space-y-3">
                  {plan.actions
                    .filter((a) => a.phase === phase)
                    .map((a) => (
                      <ActionCard key={a.id} action={a} money={money} onToggle={() => onToggle(a.id)} />
                    ))}
                </ul>
              </div>
            ))}

          <p className="text-[11px] text-ink-400">
            Money figures come only from the report&apos;s &quot;money left on the table&quot; estimates and their assumptions. Several actions can
            share one estimate, so don&apos;t add them up. {plan.generatedBy === "ai" ? "Plan written by AI and checked against your report." : "Rule-based plan (add an AI key for a plan tailored to your answers)."}
          </p>
        </div>
      )}
    </section>
  );
}
