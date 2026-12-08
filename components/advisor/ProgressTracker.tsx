"use client";

import { useEffect, useMemo, useState } from "react";
import {
  TRACKED,
  baselineFromReport,
  buildCheckIn,
  formatValue,
  inputFromProfile,
  isCheckInDue,
  monthLabel,
  monthOf,
  planVsResults,
  upsertCheckIn,
  type CheckIn,
  type CheckInInput,
} from "@/lib/advisor/checkins";
import type { HealthReport } from "@/lib/advisor/report";
import { AREAS } from "@/lib/advisor/scoring";
import type { BusinessProfile } from "@/lib/advisor/types";
import { loadCheckIns, saveCheckIns } from "@/lib/client/advisorStore";
import TrendChart from "./TrendChart";

const FIELDS: { key: keyof Omit<CheckInInput, "month" | "whatChanged">; label: string; hint: string }[] = [
  { key: "leadsPerMonth", label: "Enquiries this month", hint: "e.g. 120" },
  { key: "salesPerMonth", label: "Sales / orders", hint: "e.g. 40" },
  { key: "avgOrderValue", label: "Average order value", hint: "e.g. 3,500" },
  { key: "monthlyRevenue", label: "Revenue", hint: "e.g. 1.5 lakh" },
  { key: "monthlyCosts", label: "Total costs", hint: "e.g. 90k" },
  { key: "repeatRate", label: "Repeat customers", hint: "e.g. 25%" },
  { key: "responseTimeHours", label: "Average reply time (hours)", hint: "e.g. 2" },
];

export default function ProgressTracker({ profile, report }: { profile: BusinessProfile; report: HealthReport }) {
  const [history, setHistory] = useState<CheckIn[]>([]);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState<CheckInInput>(() => ({ ...inputFromProfile(profile, monthOf(new Date())), whatChanged: "" }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    const saved = loadCheckIns<CheckIn>();
    setHistory(saved);
    const last = saved.filter((h) => !h.baseline).at(-1);
    // Pre-fill with last month's numbers so the owner only changes what moved.
    if (last) setInput({ ...last.input, month: monthOf(new Date()), whatChanged: "" });
  }, []);

  const currency = report.currency;
  const timeline = useMemo(() => {
    // The report's numbers are month 0 until the owner saves a first check-in.
    return history.some((h) => h.baseline) ? history : upsertCheckIn(history, baselineFromReport(profile, report));
  }, [history, profile, report]);
  const latest = history.filter((h) => !h.baseline).at(-1);
  const due = isCheckInDue(timeline);
  const results = planVsResults(timeline, report.plan);

  async function save() {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month)) return setError("Pick a month.");
    if (!FIELDS.some((f) => input[f.key].trim())) return setError("Fill in at least one number.");
    setBusy(true);
    setError(null);
    try {
      const entry = buildCheckIn(profile, input, report);
      let next = upsertCheckIn(timeline, entry);
      const idx = next.findIndex((h) => h.id === entry.id);
      if (idx > 0) {
        const res = await fetch("/api/advisor/checkin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ history: next.slice(Math.max(0, idx - 5), idx + 1), currency, plan: report.plan }),
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.summary) next = next.map((h) => (h.id === entry.id ? { ...h, summary: json.summary } : h));
      }
      setHistory(next);
      saveCheckIns(next);
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function remove(id: string) {
    if (!window.confirm("Delete this check-in?")) return;
    const next = history.filter((h) => h.id !== id);
    setHistory(next);
    saveCheckIns(next);
  }

  const labels = timeline.map((h) => (h.baseline ? `${monthLabel(h.month)} (start)` : monthLabel(h.month)));

  return (
    <section id="progress" className="scroll-mt-6 rounded-2xl border border-ink-100 bg-white p-6 print:break-before-page print:border-ink-300">
      {due && !open && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-signal-50 px-4 py-3 print:hidden">
          <p className="text-sm text-signal-800">
            <span className="font-semibold">Time for your monthly check-in.</span> It takes about 2 minutes and shows if the plan is working.
          </p>
          <button onClick={() => setOpen(true)} className="rounded-full bg-signal-600 px-4 py-1.5 text-sm font-semibold text-white">
            Start check-in
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Progress over time</h3>
          <p className="mt-1 max-w-xl text-xs text-ink-500">
            Add your numbers once a month. Your report is the starting point. Everything stays in this browser.
          </p>
        </div>
        {!open && (
          <button onClick={() => setOpen(true)} className="rounded-full bg-ink-900 px-4 py-2 text-sm font-semibold text-white print:hidden">
            Add monthly check-in
          </button>
        )}
      </div>

      {open && (
        <div className="mt-5 rounded-xl border border-ink-100 bg-ink-50 p-4 print:hidden">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-ink-700">
              Month
              <input
                type="month"
                value={input.month}
                max={monthOf(new Date())}
                onChange={(e) => setInput({ ...input, month: e.target.value })}
                className="mt-1 w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm"
              />
            </label>
            {FIELDS.map((f) => (
              <label key={f.key} className="text-xs font-medium text-ink-700">
                {f.label}
                <input
                  value={input[f.key]}
                  placeholder={f.hint}
                  maxLength={f.key === "monthlyCosts" ? 500 : 40}
                  onChange={(e) => setInput({ ...input, [f.key]: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm"
                />
              </label>
            ))}
          </div>
          <label className="mt-3 block text-xs font-medium text-ink-700">
            What changed this month? (optional)
            <textarea
              value={input.whatChanged}
              maxLength={1000}
              rows={2}
              placeholder="e.g. Started quick replies, Eid rush, one staff member left"
              onChange={(e) => setInput({ ...input, whatChanged: e.target.value })}
              className="mt-1 w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm"
            />
          </label>
          <p className="mt-2 text-[11px] text-ink-500">Pre-filled with your last numbers. Change what's different. Saving the same month again replaces it.</p>
          {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button onClick={() => void save()} disabled={busy} className="rounded-full bg-signal-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {busy ? "Saving and reviewing…" : "Save check-in"}
            </button>
            <button onClick={() => setOpen(false)} className="rounded-full px-4 py-2 text-sm text-ink-500">
              Cancel
            </button>
          </div>
        </div>
      )}

      {latest?.summary && (
        <div className="mt-5 rounded-xl border border-signal-200 p-4 print:break-inside-avoid">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-signal-800">{monthLabel(latest.month)} review</p>
          <p className="mt-1 font-semibold">{latest.summary.headline}</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold text-signal-800">Improved</p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-ink-700">
                {latest.summary.improved.length ? latest.summary.improved.map((s, i) => <li key={i}>{s}</li>) : <li className="text-ink-400">Nothing clear yet</li>}
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold text-red-700">Got worse</p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-ink-700">
                {latest.summary.worse.length ? latest.summary.worse.map((s, i) => <li key={i}>{s}</li>) : <li className="text-ink-400">Nothing</li>}
              </ul>
            </div>
          </div>
          <p className="mt-3 rounded-lg bg-ink-50 px-3 py-2 text-sm print:bg-transparent">
            <span className="font-semibold">Focus next month: </span>
            {latest.summary.focus}
          </p>
        </div>
      )}

      {timeline.length < 2 ? (
        <p className="mt-5 rounded-xl bg-ink-50 px-4 py-3 text-sm text-ink-600">
          Your report is saved as the starting point. Add your first monthly check-in to see trends, score history and whether your plan is working.
        </p>
      ) : (
        <div className="mt-6 space-y-6">
          <div>
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold">Key numbers</h4>
              <button onClick={() => setShowTable((s) => !s)} className="text-xs font-semibold text-signal-700 print:hidden">
                {showTable ? "Show charts" : "Show as table"}
              </button>
            </div>
            {showTable ? (
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-ink-500">
                    <tr>
                      <th className="py-1 pr-3 font-medium">Month</th>
                      {TRACKED.map((t) => (
                        <th key={t.key} className="py-1 pr-3 font-medium">{t.label}</th>
                      ))}
                      <th className="py-1 font-medium">Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {timeline.map((h, i) => (
                      <tr key={h.id} className="border-t border-ink-100">
                        <td className="py-1.5 pr-3 font-medium">{labels[i]}</td>
                        {TRACKED.map((t) => (
                          <td key={t.key} className="py-1.5 pr-3 tabular-nums">
                            {h.metrics[t.key] === null ? "–" : formatValue(h.metrics[t.key]!, t.format, currency)}
                          </td>
                        ))}
                        <td className="py-1.5 tabular-nums">{h.overall ?? "–"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {TRACKED.map((t) => (
                  <TrendChart
                    key={t.key}
                    title={t.label}
                    better={t.better}
                    format={(v) => formatValue(v, t.format, currency)}
                    points={timeline.map((h, i) => ({ label: labels[i], value: h.metrics[t.key] }))}
                  />
                ))}
              </div>
            )}
          </div>

          <div>
            <h4 className="text-sm font-semibold">Score history</h4>
            <div className="mt-2 grid gap-3 lg:grid-cols-[1fr_1.4fr]">
              <TrendChart
                title="Overall score"
                better="up"
                format={(v) => `${Math.round(v)}/100`}
                points={timeline.map((h, i) => ({ label: labels[i], value: h.overall }))}
              />
              <div className="overflow-x-auto rounded-xl border border-ink-100 p-3">
                <table className="w-full text-left text-xs">
                  <thead className="text-ink-500">
                    <tr>
                      <th className="pb-1 pr-2 font-medium">Area</th>
                      {timeline.slice(-4).map((h, i) => (
                        <th key={h.id} className="pb-1 pr-2 text-right font-medium">{labels[timeline.length - Math.min(4, timeline.length) + i]}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {AREAS.map((a) => (
                      <tr key={a.id} className="border-t border-ink-100">
                        <td className="py-1 pr-2">
                          {a.label}
                          {a.source === "ai" && <span className="text-ink-400" title="Judged in the report; changes when you regenerate it"> *</span>}
                        </td>
                        {timeline.slice(-4).map((h) => (
                          <td key={h.id} className="py-1 pr-2 text-right tabular-nums">{h.areas[a.id] ?? "–"}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-2 text-[10px] text-ink-400">* Judged from your whole profile, so it only changes when you regenerate the report.</p>
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold">Plan vs results</h4>
            {results.length === 0 ? (
              <p className="mt-1 text-sm text-ink-500">
                Tick actions in your growth plan, then add a check-in after them to see whether the numbers moved.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {results.map((r) => {
                  const t = TRACKED.find((x) => x.key === r.metric)!;
                  return (
                    <li key={r.actionId} className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-ink-50 px-4 py-2.5 text-sm print:bg-transparent">
                      <span>
                        <span className="font-medium">{r.title}</span>
                        <span className="text-ink-500"> · done {monthLabel(r.doneMonth)}</span>
                      </span>
                      <span className={r.good === null ? "text-ink-500" : r.good ? "text-signal-800" : "text-red-700"}>
                        {r.label}: {formatValue(r.before, t.format, currency)} → {formatValue(r.after, t.format, currency)}{" "}
                        {r.good === null ? "(no clear change)" : r.good ? "▲" : "▼"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-2 text-[11px] text-ink-400">
              This shows what happened after each action, not proof that the action caused it. Seasons and other changes matter too.
            </p>
          </div>

          <div className="print:hidden">
            <h4 className="text-sm font-semibold">Check-ins</h4>
            <ul className="mt-1 divide-y divide-ink-100 text-sm">
              {history
                .filter((h) => !h.baseline)
                .map((h) => (
                  <li key={h.id} className="flex items-center justify-between py-1.5">
                    <span>
                      {monthLabel(h.month)}
                      {h.input.whatChanged && <span className="text-ink-500"> · {h.input.whatChanged.slice(0, 80)}</span>}
                    </span>
                    <button onClick={() => remove(h.id)} className="text-xs text-ink-400 hover:text-red-700">
                      Delete
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
