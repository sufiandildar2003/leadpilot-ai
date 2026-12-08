"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import type { AdvisorEvent, SuggestedAction, WebSource } from "@/lib/advisor/chat/agent";
import { MAX_SEARCHES_PER_CHAT } from "@/lib/advisor/chat/limits";
import type { CheckIn } from "@/lib/advisor/checkins";
import type { HealthReport } from "@/lib/advisor/report";
import type { BusinessProfile } from "@/lib/advisor/types";
import { clearChat, loadChat, loadCheckIns, saveChat } from "@/lib/client/advisorStore";
import { readNdjson } from "@/lib/client/ndjson";

type Msg = {
  role: "user" | "assistant";
  content: string;
  searches?: { query: string; sources: WebSource[] }[];
  suggestion?: SuggestedAction & { added?: boolean; existed?: boolean };
  error?: boolean;
};

const STARTERS = [
  "What should I fix first, and why?",
  "What are my competitors doing better than me?",
  "Write a WhatsApp message to bring back old customers",
  "Why did my numbers change this month?",
];

/** Shows [S3] / [W1] markers as links to their sources. */
function Cited({ text, research, web }: { text: string; research: { id: string; url: string; title: string }[]; web: WebSource[] }) {
  const parts = text.split(/(\[[SW]\d+\])/g);
  return (
    <>
      {parts.map((part, i) => {
        const m = part.match(/^\[([SW]\d+)\]$/);
        const src = m ? (m[1].startsWith("S") ? research : web).find((s) => s.id === m[1]) : undefined;
        return src ? (
          <a key={i} href={src.url} target="_blank" rel="noopener noreferrer" title={src.title} className="mx-0.5 rounded bg-ink-100 px-1 font-mono text-[10px] text-ink-600 hover:bg-signal-100">
            {m![1]}
          </a>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        );
      })}
    </>
  );
}

export default function AdvisorChat({
  profile,
  report,
  onAddAction,
}: {
  profile: BusinessProfile;
  report: HealthReport;
  onAddAction: (a: SuggestedAction) => boolean;
}) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMsgs(loadChat<Msg>()), []);
  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), [msgs, open]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const research = report.research?.sources ?? [];
  const searchesUsed = msgs.reduce((n, m) => n + (m.searches?.length ?? 0), 0);

  function persist(next: Msg[]) {
    setMsgs(next);
    if (!busy) saveChat(next);
  }

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    const history: Msg[] = [...msgs.filter((m) => !m.error), { role: "user", content }];
    let reply: Msg = { role: "assistant", content: "" };
    setMsgs([...history, reply]);
    setDraft("");
    setBusy(true);

    const update = (patch: Partial<Msg>) => {
      reply = { ...reply, ...patch };
      setMsgs([...history, reply]);
    };

    try {
      const res = await fetch("/api/advisor/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history.filter((m) => m.content.trim()).map(({ role, content }) => ({ role, content })),
          profile,
          report,
          checkIns: loadCheckIns<CheckIn>().slice(-7),
          searchesUsed,
        }),
      });
      if (!res.ok || !res.body) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || "The advisor is unavailable right now.");
      }
      for await (const e of readNdjson<AdvisorEvent>(res.body)) {
        if (e.type === "text") update({ content: reply.content + e.delta });
        else if (e.type === "search") update({ searches: [...(reply.searches ?? []), { query: e.query, sources: e.sources }] });
        else if (e.type === "suggestion") update({ suggestion: e.action });
        else if (e.type === "error") update({ content: reply.content || e.message, error: !reply.content });
      }
      if (!reply.content.trim() && !reply.suggestion) update({ content: "Sorry, I couldn't answer that. Please try again.", error: true });
    } catch (err) {
      update({ content: (err as Error).message, error: true });
    } finally {
      setBusy(false);
      saveChat([...history, reply]);
    }
  }

  function add(i: number) {
    const m = msgs[i];
    if (!m.suggestion || m.suggestion.added) return;
    const existed = !onAddAction(m.suggestion);
    persist(msgs.map((x, j) => (j === i ? { ...x, suggestion: { ...x.suggestion!, added: true, existed } } : x)));
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-40 rounded-full bg-ink-900 px-5 py-3 text-sm font-semibold text-white shadow-lg hover:bg-ink-800 print:hidden"
      >
        💬 Ask your advisor
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-ink-950/30 print:hidden" onClick={() => setOpen(false)}>
          <aside
            role="dialog"
            aria-label="Growth Advisor chat"
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full flex-col bg-white shadow-2xl sm:w-[440px]"
          >
            <header className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
              <div>
                <p className="font-semibold">Your Growth Advisor</p>
                <p className="text-[11px] text-ink-500">Knows your profile, report, research, plan and check-ins</p>
              </div>
              <div className="flex items-center gap-2">
                {msgs.length > 0 && (
                  <button
                    onClick={() => {
                      if (window.confirm("Clear this conversation?")) {
                        clearChat();
                        setMsgs([]);
                      }
                    }}
                    disabled={busy}
                    className="text-xs text-ink-400 hover:text-red-700"
                  >
                    Clear
                  </button>
                )}
                <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-full px-2 text-lg text-ink-500 hover:bg-ink-50">
                  ×
                </button>
              </div>
            </header>

            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
              {msgs.length === 0 && (
                <div>
                  <p className="text-sm text-ink-600">
                    Ask anything about growing {report.businessName || "your business"}. I&apos;ll answer from your own data, and search the web when I need current facts.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {STARTERS.map((s) => (
                      <button key={s} onClick={() => void send(s)} className="rounded-full border border-ink-200 px-3 py-1.5 text-left text-xs text-ink-700 hover:border-signal-500">
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {msgs.map((m, i) => {
                const web = (m.searches ?? []).flatMap((s) => s.sources);
                return (
                  <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
                    <div
                      className={
                        m.role === "user"
                          ? "max-w-[85%] rounded-2xl rounded-br-sm bg-ink-900 px-3.5 py-2 text-sm text-white"
                          : `text-sm leading-relaxed ${m.error ? "text-red-700" : "text-ink-800"}`
                      }
                    >
                      {m.searches?.map((s, k) => (
                        <p key={k} className="mb-1 text-[11px] text-ink-400">
                          🔎 Searched: {s.query}
                        </p>
                      ))}
                      <p className="whitespace-pre-wrap">
                        {m.role === "assistant" ? <Cited text={m.content} research={research} web={web} /> : m.content}
                        {busy && i === msgs.length - 1 && m.role === "assistant" && <span className="ml-0.5 animate-pulse">▍</span>}
                      </p>

                      {m.suggestion && (
                        <div className="mt-3 rounded-xl border border-signal-200 bg-signal-50/50 p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-signal-800">
                            Suggested plan action · Days {m.suggestion.phase === 30 ? "1–30" : m.suggestion.phase === 60 ? "31–60" : "61–90"}
                          </p>
                          <p className="mt-1 font-semibold">{m.suggestion.title}</p>
                          <p className="mt-1 text-xs text-ink-600">{m.suggestion.why}</p>
                          <ol className="mt-2 list-decimal space-y-0.5 pl-4 text-xs text-ink-700">
                            {m.suggestion.steps.map((s, k) => (
                              <li key={k}>{s}</li>
                            ))}
                          </ol>
                          <button
                            onClick={() => add(i)}
                            disabled={m.suggestion.added || busy}
                            className="mt-3 rounded-full bg-signal-600 px-3 py-1.5 text-xs font-semibold text-white disabled:bg-ink-200 disabled:text-ink-600"
                          >
                            {m.suggestion.existed ? "Already in your plan" : m.suggestion.added ? "✓ Added to your plan" : "Add to my plan"}
                          </button>
                        </div>
                      )}

                      {web.length > 0 && (
                        <ol className="mt-2 space-y-0.5 text-[11px] text-ink-500">
                          {web.map((w) => (
                            <li key={w.id}>
                              [{w.id}]{" "}
                              <a href={w.url} target="_blank" rel="noopener noreferrer" className="underline decoration-ink-200">
                                {w.title}
                              </a>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(draft);
              }}
              className="border-t border-ink-100 p-3"
            >
              <div className="flex gap-2">
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send(draft);
                    }
                  }}
                  rows={2}
                  maxLength={2000}
                  placeholder="Ask about your business…"
                  className="flex-1 resize-none rounded-xl border border-ink-200 px-3 py-2 text-sm focus:border-signal-500 focus:outline-none"
                />
                <button type="submit" disabled={busy || !draft.trim()} className="self-end rounded-xl bg-signal-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
                  Send
                </button>
              </div>
              <p className="mt-1.5 text-[10px] text-ink-400">
                Saved in this browser. Web searches left: {Math.max(0, MAX_SEARCHES_PER_CHAT - searchesUsed)}. Business guidance only, not legal, tax or financial advice.
              </p>
            </form>
          </aside>
        </div>
      )}
    </>
  );
}
