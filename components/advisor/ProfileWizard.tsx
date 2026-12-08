"use client";

import { useEffect, useRef, useState } from "react";
import { isReadyForAnalysis, sectionCompletion } from "@/lib/advisor/completeness";
import { CHANNELS, SECTIONS, emptyProfile, type BusinessProfile } from "@/lib/advisor/types";
import { baselineFromReport, isCheckInDue, upsertCheckIn, type CheckIn } from "@/lib/advisor/checkins";
import type { SuggestedAction } from "@/lib/advisor/chat/agent";
import { buildDemoWorkspace } from "@/lib/advisor/demo";
import { addChatAction, carryProgress } from "@/lib/advisor/plan";
import type { HealthReport } from "@/lib/advisor/report";
import {
  EXAMPLE_PROFILE,
  clearProfile,
  clearChat,
  clearCheckIns,
  clearReport,
  loadCheckIns,
  saveCheckIns,
  downloadProfile,
  loadProfile,
  loadReport,
  readProfileFile,
  saveProfile,
  saveReport,
} from "@/lib/client/advisorStore";
import { Area, Choice, MultiChoice, Rows, Text } from "./fields";
import AdvisorChat from "./AdvisorChat";
import ProgressTracker from "./ProgressTracker";
import ReportView from "./ReportView";

type Stage = "form" | "followups" | "done";

const DEMO_CONFIRM = "Replace the business saved in this browser with the sample bakery demo?";

export default function ProfileWizard() {
  const [profile, setProfile] = useState<BusinessProfile>(emptyProfile);
  const [loaded, setLoaded] = useState(false);
  const [section, setSection] = useState(0);
  const [stage, setStage] = useState<Stage>("form");
  const [questions, setQuestions] = useState<string[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [report, setReport] = useState<HealthReport | null>(null);
  const [reportBusy, setReportBusy] = useState(false);
  const [researchBusy, setResearchBusy] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);
  const [planBusy, setPlanBusy] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = loadProfile();
    if (saved) {
      setProfile(saved);
      if (saved.followUps.length) setStage("done");
    }
    setReport(loadReport<HealthReport>());
    setLoaded(true);
  }, []);

  // Autosave every change once the saved profile has loaded.
  useEffect(() => {
    if (loaded) saveProfile(profile);
  }, [profile, loaded]);

  const set = <K extends keyof BusinessProfile>(key: K, value: BusinessProfile[K]) =>
    setProfile((p) => ({ ...p, [key]: value, updatedAt: new Date().toISOString() }));

  const overall =
    SECTIONS.reduce((sum, s) => sum + sectionCompletion(profile, s.id), 0) / SECTIONS.length;
  const current = SECTIONS[section];

  async function finish() {
    if (!isReadyForAnalysis(profile)) {
      setNotice("Please fill at least: business name, industry, products, one workflow step and your biggest problems.");
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/advisor/followups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not prepare follow-up questions.");
      setQuestions(json.questions);
      setAnswers(json.questions.map(() => ""));
      setStage(json.questions.length ? "followups" : "done");
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function saveFollowUps() {
    set(
      "followUps",
      questions.map((question, i) => ({ question, answer: answers[i]?.trim() ?? "" })).filter((f) => f.answer),
    );
    setStage("done");
  }

  async function runResearch() {
    if (!report) return;
    setResearchBusy(true);
    setResearchError(null);
    try {
      const res = await fetch("/api/advisor/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Research failed.");
      const next: HealthReport = { ...report, research: json.research };
      setReport(next);
      saveReport(next);
    } catch (e) {
      setResearchError((e as Error).message);
    } finally {
      setResearchBusy(false);
    }
  }

  const [checkInDue, setCheckInDue] = useState(false);
  useEffect(() => {
    if (!report) return setCheckInDue(false);
    const saved = loadCheckIns<CheckIn>();
    const timeline = saved.some((h) => h.baseline) ? saved : upsertCheckIn(saved, baselineFromReport(profile, report));
    setCheckInDue(isCheckInDue(timeline));
    // Only re-check when a different report is loaded.
  }, [report?.generatedAt]);

  function updateReport(next: HealthReport) {
    setReport(next);
    saveReport(next);
  }

  async function buildPlan() {
    if (!report) return;
    setPlanBusy(true);
    setPlanError(null);
    try {
      const { plan: _old, ...reportOnly } = report;
      const res = await fetch("/api/advisor/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, report: reportOnly }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not build the plan.");
      updateReport({ ...report, plan: carryProgress(json.plan, report.plan) });
    } catch (e) {
      setPlanError((e as Error).message);
    } finally {
      setPlanBusy(false);
    }
  }

  /** Loads the full sample workspace (fictional bakery with 3 months of history). */
  function loadDemo(skipConfirm = false) {
    const hasData = Boolean(report && !report.sample) || Boolean(profile.basics.businessName.trim() && !report?.sample);
    if (!skipConfirm && hasData && !window.confirm(DEMO_CONFIRM)) return;
    const demo = buildDemoWorkspace(EXAMPLE_PROFILE);
    clearChat();
    saveCheckIns(demo.checkIns);
    saveProfile(demo.profile);
    setProfile(demo.profile);
    updateReport(demo.report);
    setStage("done");
    setNotice(null);
  }

  // /advisor?demo=1 opens the demo directly (used by the homepage button).
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("demo") !== "1") return;
    window.history.replaceState(null, "", window.location.pathname);
    // Read storage directly: state from the first render isn't loaded yet.
    const savedReport = loadReport<HealthReport>();
    const savedProfile = loadProfile();
    const ownData = savedReport ? !savedReport.sample : Boolean(savedProfile?.basics.businessName.trim());
    if (ownData && !window.confirm(DEMO_CONFIRM)) return;
    loadDemo(true);
    // Runs once on first load.
  }, []);

  /** Called from the chat panel. Returns false if the action is already in the plan. */
  function addSuggestedAction(action: SuggestedAction): boolean {
    if (!report) return false;
    const plan = addChatAction(report.plan, action, report, profile.goals.goal12Months.trim());
    if (!plan) return false;
    updateReport({ ...report, plan });
    return true;
  }

  function togglePlanAction(id: string) {
    if (!report?.plan) return;
    const actions = report.plan.actions.map((a) =>
      a.id === id ? (a.done ? { ...a, done: false, doneAt: undefined } : { ...a, done: true, doneAt: new Date().toISOString() }) : a,
    );
    updateReport({ ...report, plan: { ...report.plan, actions } });
  }

  async function generateReport() {
    setReportBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/advisor/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not create the report.");
      // Market research does not depend on the owner's numbers, so keep it across regenerations.
      const next: HealthReport = { ...json.report, research: report?.research, plan: report?.plan };
      setReport(next);
      saveReport(next);
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setReportBusy(false);
    }
  }

  async function importFile(file: File) {
    try {
      const p = await readProfileFile(file);
      setProfile(p);
      setStage(p.followUps.length ? "done" : "form");
      setNotice("Profile imported.");
    } catch (e) {
      setNotice((e as Error).message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-xs print:hidden">
        <button type="button" onClick={() => loadDemo()} className="rounded-full bg-signal-600 px-3 py-1.5 font-medium text-white hover:bg-signal-700">
          Try the full demo
        </button>
        <button type="button" onClick={() => { setProfile(EXAMPLE_PROFILE); setStage("form"); setSection(0); }} className="rounded-full border border-signal-500 px-3 py-1.5 font-medium text-signal-800 hover:bg-signal-50">
          Load example answers
        </button>
        <button type="button" onClick={() => downloadProfile(profile)} className="rounded-full border border-ink-200 bg-white px-3 py-1.5 text-ink-700 hover:border-ink-400">
          Export profile
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} className="rounded-full border border-ink-200 bg-white px-3 py-1.5 text-ink-700 hover:border-ink-400">
          Import profile
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && void importFile(e.target.files[0])}
        />
        <button
          type="button"
          onClick={() => {
            if (window.confirm("Clear this profile from this browser?")) {
              clearProfile();
              clearReport();
              clearCheckIns();
              clearChat();
              setReport(null);
              setProfile(emptyProfile());
              setStage("form");
              setSection(0);
            }
          }}
          className="rounded-full px-3 py-1.5 text-ink-400 hover:text-red-700"
        >
          Start over
        </button>
        <span className="ml-auto text-ink-400">Saved automatically in this browser only</span>
      </div>

      {notice && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 print:hidden">{notice}</p>}

      {stage === "form" && (
        <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
          <nav aria-label="Profile sections" className="space-y-1">
            <div className="mb-3">
              <div className="flex justify-between text-xs text-ink-500">
                <span>Profile complete</span>
                <span>{Math.round(overall * 100)}%</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-ink-100">
                <div className="h-2 rounded-full bg-signal-500 transition-all" style={{ width: `${overall * 100}%` }} />
              </div>
            </div>
            {SECTIONS.map((s, i) => {
              const done = sectionCompletion(profile, s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSection(i)}
                  className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm ${
                    i === section ? "bg-ink-950 text-white" : "text-ink-700 hover:bg-white"
                  }`}
                >
                  <span
                    className={`grid h-5 w-5 place-items-center rounded-full text-[10px] ${
                      done === 1 ? "bg-signal-500 text-white" : done > 0 ? "bg-amber-300 text-ink-900" : "bg-ink-200 text-ink-500"
                    }`}
                  >
                    {done === 1 ? "✓" : i + 1}
                  </span>
                  {s.title}
                </button>
              );
            })}
          </nav>

          <section className="rounded-3xl border border-ink-200 bg-white p-6">
            <p className="font-mono text-xs text-signal-500">
              Step {section + 1} of {SECTIONS.length}
            </p>
            <h2 className="mt-1 text-xl font-bold text-ink-950">{current.title}</h2>
            <p className="text-sm text-ink-500">{current.hint}</p>

            <div className="mt-6 space-y-4">
              {current.id === "basics" && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Text label="Business name *" value={profile.basics.businessName} onChange={(v) => set("basics", { ...profile.basics, businessName: v })} max={100} />
                    <Text label="Industry *" value={profile.basics.industry} onChange={(v) => set("basics", { ...profile.basics, industry: v })} placeholder="e.g. Home bakery, travel agency" max={100} />
                    <Text label="City / country" value={profile.basics.location} onChange={(v) => set("basics", { ...profile.basics, location: v })} placeholder="e.g. Islamabad, Pakistan" max={120} />
                    <Text label="Years in business" value={profile.basics.yearsInBusiness} onChange={(v) => set("basics", { ...profile.basics, yearsInBusiness: v })} max={20} />
                    <Text label="Team size" value={profile.basics.teamSize} onChange={(v) => set("basics", { ...profile.basics, teamSize: v })} placeholder="including you" max={20} />
                  </div>
                  <Choice label="Who are your customers?" value={profile.basics.model} options={["B2C", "B2B", "Both"] as const} onChange={(v) => set("basics", { ...profile.basics, model: v })} />
                  <Text label="Website / social links" value={profile.basics.links} onChange={(v) => set("basics", { ...profile.basics, links: v })} max={500} />
                </>
              )}

              {current.id === "offer" && (
                <>
                  <Area label="What do you sell? *" value={profile.offer.products} onChange={(v) => set("offer", { ...profile.offer, products: v })} max={2000} />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Text label="Price range" value={profile.offer.priceRange} onChange={(v) => set("offer", { ...profile.offer, priceRange: v })} placeholder="e.g. Rs 2,500 – 25,000" max={300} />
                    <Text label="Best-selling product or service" value={profile.offer.bestSeller} onChange={(v) => set("offer", { ...profile.offer, bestSeller: v })} max={300} />
                  </div>
                  <Area label="Why do customers choose you over others?" value={profile.offer.uniqueValue} onChange={(v) => set("offer", { ...profile.offer, uniqueValue: v })} max={1000} />
                </>
              )}

              {current.id === "customers" && (
                <>
                  <Area label="Who is your typical customer?" value={profile.customers.target} onChange={(v) => set("customers", { ...profile.customers, target: v })} max={1000} />
                  <MultiChoice label="How do customers find you?" values={profile.customers.channels} options={CHANNELS} onChange={(v) => set("customers", { ...profile.customers, channels: v })} />
                  <Area label="Most common complaints or objections" value={profile.customers.complaints} onChange={(v) => set("customers", { ...profile.customers, complaints: v })} max={1000} />
                  <Text label="Share of customers who buy again" value={profile.customers.repeatRate} onChange={(v) => set("customers", { ...profile.customers, repeatRate: v })} placeholder="e.g. 30%" max={40} />
                </>
              )}

              {current.id === "workflow" && (
                <>
                  <p className="rounded-xl bg-ink-50 px-4 py-3 text-xs text-ink-500">
                    Describe each step as it really happens today, not how it should happen. Rename, add or remove steps.
                  </p>
                  <Rows
                    items={profile.workflow.steps}
                    onChange={(steps) => set("workflow", { ...profile.workflow, steps })}
                    make={() => ({ name: "", howItWorks: "", timeTaken: "" })}
                    addLabel="Add step"
                    max={12}
                    render={(step, update, i) => (
                      <div className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-[1fr_160px] sm:pr-14">
                          <Text label={`Step ${i + 1}`} value={step.name} onChange={(v) => update({ name: v })} max={60} />
                          <Text label="Time it takes" value={step.timeTaken} onChange={(v) => update({ timeTaken: v })} placeholder="e.g. 2 hours" max={60} />
                        </div>
                        <Area label="How it works today (who, how, tools)" value={step.howItWorks} onChange={(v) => update({ howItWorks: v })} max={800} rows={2} />
                      </div>
                    )}
                  />
                  <Text label="Tools you use" value={profile.workflow.tools} onChange={(v) => set("workflow", { ...profile.workflow, tools: v })} placeholder="e.g. WhatsApp Business, Excel, Shopify" max={500} />
                </>
              )}

              {current.id === "numbers" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Text label="Currency" value={profile.numbers.currency} onChange={(v) => set("numbers", { ...profile.numbers, currency: v })} max={10} />
                  <Text label="Enquiries / leads per month" value={profile.numbers.leadsPerMonth} onChange={(v) => set("numbers", { ...profile.numbers, leadsPerMonth: v })} max={20} />
                  <Text label="Sales / orders per month" value={profile.numbers.salesPerMonth} onChange={(v) => set("numbers", { ...profile.numbers, salesPerMonth: v })} max={20} />
                  <Text label="Average order value" value={profile.numbers.avgOrderValue} onChange={(v) => set("numbers", { ...profile.numbers, avgOrderValue: v })} max={30} />
                  <Text label="Monthly revenue" value={profile.numbers.monthlyRevenue} onChange={(v) => set("numbers", { ...profile.numbers, monthlyRevenue: v })} max={30} />
                  <Text label="Average reply time to a new enquiry (hours)" value={profile.numbers.responseTimeHours} onChange={(v) => set("numbers", { ...profile.numbers, responseTimeHours: v })} max={20} />
                  <div className="sm:col-span-2">
                    <Area label="Main monthly costs" value={profile.numbers.monthlyCosts} onChange={(v) => set("numbers", { ...profile.numbers, monthlyCosts: v })} placeholder="e.g. rent 50k, salaries 120k, ads 20k" max={300} rows={2} />
                  </div>
                </div>
              )}

              {current.id === "marketing" && (
                <Rows
                  items={profile.marketing}
                  onChange={(m) => set("marketing", m)}
                  make={() => ({ channel: "", monthlySpend: "", result: "" })}
                  addLabel="Add channel"
                  max={12}
                  render={(m, update) => (
                    <div className="grid gap-3 sm:grid-cols-[1fr_140px] sm:pr-14">
                      <Text label="Channel" value={m.channel} onChange={(v) => update({ channel: v })} placeholder="e.g. Instagram ads" max={80} />
                      <Text label="Monthly spend" value={m.monthlySpend} onChange={(v) => update({ monthlySpend: v })} placeholder="0 if free" max={30} />
                      <div className="sm:col-span-2">
                        <Text label="What results does it bring?" value={m.result} onChange={(v) => update({ result: v })} max={300} />
                      </div>
                    </div>
                  )}
                />
              )}

              {current.id === "competitors" && (
                <Rows
                  items={profile.competitors}
                  onChange={(c) => set("competitors", c)}
                  make={() => ({ name: "", url: "", betterAt: "" })}
                  addLabel="Add competitor"
                  max={8}
                  render={(c, update) => (
                    <div className="grid gap-3 sm:grid-cols-2 sm:pr-14">
                      <Text label="Competitor name" value={c.name} onChange={(v) => update({ name: v })} max={100} />
                      <Text label="Website or social link" value={c.url} onChange={(v) => update({ url: v })} max={300} />
                      <div className="sm:col-span-2">
                        <Text label="What do they do better than you?" value={c.betterAt} onChange={(v) => update({ betterAt: v })} max={500} />
                      </div>
                    </div>
                  )}
                />
              )}

              {current.id === "goals" && (
                <>
                  <Area label="Where do you want the business to be in 12 months?" value={profile.goals.goal12Months} onChange={(v) => set("goals", { ...profile.goals, goal12Months: v })} />
                  <Area label="Biggest problems right now *" value={profile.goals.biggestProblems} onChange={(v) => set("goals", { ...profile.goals, biggestProblems: v })} max={2000} rows={4} />
                  <Area label="What have you already tried?" value={profile.goals.alreadyTried} onChange={(v) => set("goals", { ...profile.goals, alreadyTried: v })} max={1500} />
                </>
              )}
            </div>

            <div className="mt-8 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSection((s) => Math.max(0, s - 1))}
                disabled={section === 0}
                className="rounded-xl px-4 py-2 text-sm text-ink-700 hover:bg-ink-50 disabled:opacity-30"
              >
                ← Back
              </button>
              {section < SECTIONS.length - 1 ? (
                <button type="button" onClick={() => setSection((s) => s + 1)} className="rounded-xl bg-ink-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink-800">
                  Next →
                </button>
              ) : (
                <button type="button" onClick={() => void finish()} disabled={busy} className="rounded-xl bg-signal-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-signal-800 disabled:opacity-50">
                  {busy ? "Reviewing your answers…" : "Finish profile"}
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {stage === "followups" && (
        <section className="mx-auto max-w-2xl rounded-3xl border border-ink-200 bg-white p-6">
          <h2 className="text-xl font-bold text-ink-950">A few follow-up questions</h2>
          <p className="text-sm text-ink-500">
            These details help the advisor judge your business accurately. Skip any you don&apos;t know.
          </p>
          <div className="mt-6 space-y-4">
            {questions.map((q, i) => (
              <Area key={q} label={q} value={answers[i] ?? ""} onChange={(v) => setAnswers((a) => a.map((x, j) => (j === i ? v : x)))} max={1500} />
            ))}
          </div>
          <div className="mt-6 flex justify-between">
            <button type="button" onClick={() => setStage("form")} className="rounded-xl px-4 py-2 text-sm text-ink-700 hover:bg-ink-50">
              ← Edit profile
            </button>
            <button type="button" onClick={saveFollowUps} className="rounded-xl bg-ink-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink-800">
              Save answers
            </button>
          </div>
        </section>
      )}

      {stage === "done" && (
        <>
          <section className="mx-auto max-w-2xl rounded-3xl border border-signal-300 bg-white p-6 text-center print:hidden">
            <p className="text-3xl">✓</p>
            <h2 className="mt-2 text-xl font-bold text-ink-950">{profile.basics.businessName || "Your"} profile is ready</h2>
            <p className="mt-1 text-sm text-ink-500">
              {Math.round(overall * 100)}% complete · {profile.workflow.steps.filter((s) => s.howItWorks.trim()).length} workflow steps ·{" "}
              {profile.followUps.length} follow-up answers
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => void generateReport()}
                disabled={reportBusy}
                className="rounded-xl bg-signal-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-signal-800 disabled:opacity-50"
              >
                {reportBusy ? "Analyzing your business…" : report ? "Update Health Report" : "Generate Business Health Report"}
              </button>
              <button type="button" onClick={() => setStage("form")} className="rounded-xl border border-ink-200 px-4 py-2 text-sm text-ink-700 hover:border-ink-400">
                Edit profile
              </button>
            </div>
            {report && new Date(profile.updatedAt) > new Date(report.generatedAt) && (
              <p className="mt-3 text-xs text-amber-800">Your profile changed since this report. Update it to include the changes.</p>
            )}
          </section>
          {report && checkInDue && (
            <a
              href="#progress"
              className="block rounded-2xl bg-signal-50 px-5 py-3 text-sm text-signal-800 hover:bg-signal-100 print:hidden"
            >
              <span className="font-semibold">It&apos;s been a month: time for your check-in.</span> See if your plan is working →
            </a>
          )}
          {report && (
            <ReportView
              report={report}
              onRegenerate={() => void generateReport()}
              busy={reportBusy}
              onResearch={() => void runResearch()}
              researchBusy={researchBusy}
              researchError={researchError}
              onBuildPlan={() => void buildPlan()}
              onTogglePlan={togglePlanAction}
              planBusy={planBusy}
              planError={planError}
            />
          )}
          {report && <ProgressTracker key={report.generatedAt} profile={profile} report={report} />}
          {report && <AdvisorChat profile={profile} report={report} onAddAction={addSuggestedAction} />}
        </>
      )}
    </div>
  );
}
