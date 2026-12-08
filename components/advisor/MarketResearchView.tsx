"use client";

import type { MarketResearch, Source } from "@/lib/advisor/research";

const KIND_LABEL: Record<Source["kind"], string> = {
  competitor: "Competitors",
  local: "Local market",
  trend: "Trends",
  practice: "Best practices",
};

function Cites({ ids, sources }: { ids: string[]; sources: Source[] }) {
  return (
    <span className="ml-1 whitespace-nowrap">
      {ids.map((id) => {
        const src = sources.find((s) => s.id === id);
        return (
          <a
            key={id}
            href={src?.url}
            target="_blank"
            rel="noopener noreferrer"
            title={src?.title}
            className="ml-0.5 rounded bg-ink-100 px-1 font-mono text-[10px] text-ink-600 hover:bg-signal-100 print:bg-transparent"
          >
            {id}
          </a>
        );
      })}
    </span>
  );
}

export default function MarketResearchView({
  research,
  onRun,
  busy,
  error,
}: {
  research?: MarketResearch;
  onRun: () => void;
  busy: boolean;
  error: string | null;
}) {
  const s = research?.sources ?? [];

  return (
    <section className="rounded-2xl border border-ink-100 bg-white p-6 print:break-before-page print:border-ink-300">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">What others are doing</h3>
          <p className="mt-1 max-w-xl text-xs text-ink-500">
            Live web research on your competitors, local market, industry trends and best practices. Only your industry, city
            and competitor names are searched. Your numbers never leave this report.
          </p>
        </div>
        <button
          onClick={onRun}
          disabled={busy}
          className="rounded-full bg-ink-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 print:hidden"
        >
          {busy ? "Researching… (up to a minute)" : research ? "Refresh research" : "Run market research"}
        </button>
      </div>

      {error && <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{error}</p>}

      {research && (
        <div className="mt-5 space-y-6">
          <p className="text-[11px] text-ink-400">
            Researched {new Date(research.generatedAt).toLocaleDateString(undefined, { dateStyle: "long" })} · {s.length} sources.
            Markets change: refresh every few months.
          </p>
          {research.note && <p className="rounded-xl bg-ink-50 px-4 py-3 text-sm text-ink-700">{research.note}</p>}

          {research.localLandscape && (
            <div>
              <h4 className="text-sm font-semibold">Your local market</h4>
              <p className="mt-1 text-sm leading-relaxed text-ink-700">
                {research.localLandscape.text}
                <Cites ids={research.localLandscape.citations} sources={s} />
              </p>
            </div>
          )}

          {research.competitors.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold">Competitors</h4>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {research.competitors.map((c, i) => (
                  <div key={i} className="rounded-xl border border-ink-100 p-4 print:break-inside-avoid">
                    <p className="font-semibold">
                      {c.url ? (
                        <a href={c.url} target="_blank" rel="noopener noreferrer" className="underline decoration-ink-200">
                          {c.name}
                        </a>
                      ) : (
                        c.name
                      )}
                      <Cites ids={c.citations} sources={s} />
                    </p>
                    <p className="mt-1 text-sm text-ink-700">{c.whatTheyDo}</p>
                    <p className="mt-2 text-sm text-signal-800">
                      <span className="font-semibold">They do better: </span>
                      {c.doBetter}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {[
            { title: "Industry trends", rows: research.trends.map((t) => ({ a: t.trend, b: t.whyItMatters, c: t.citations })) },
            { title: "Best practices to copy", rows: research.bestPractices.map((p) => ({ a: p.practice, b: p.howToApply, c: p.citations })) },
            { title: "Opportunities for you", rows: research.opportunities.map((o) => ({ a: o.idea, b: `First step: ${o.firstStep}`, c: o.citations })) },
          ]
            .filter((g) => g.rows.length)
            .map((g) => (
              <div key={g.title}>
                <h4 className="text-sm font-semibold">{g.title}</h4>
                <ul className="mt-2 space-y-2">
                  {g.rows.map((r, i) => (
                    <li key={i} className="rounded-xl bg-ink-50 px-4 py-3 text-sm print:break-inside-avoid print:bg-transparent">
                      <p className="font-medium">
                        {r.a}
                        <Cites ids={r.c} sources={s} />
                      </p>
                      <p className="mt-1 text-ink-700">{r.b}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

          <div>
            <h4 className="text-sm font-semibold">Sources</h4>
            {(Object.keys(KIND_LABEL) as Source["kind"][])
              .filter((k) => s.some((x) => x.kind === k))
              .map((k) => (
                <div key={k} className="mt-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">{KIND_LABEL[k]}</p>
                  <ol className="mt-1 space-y-1">
                    {s
                      .filter((x) => x.kind === k)
                      .map((x) => (
                        <li key={x.id} className="text-xs text-ink-600">
                          <span className="font-mono">[{x.id}]</span>{" "}
                          <a href={x.url} target="_blank" rel="noopener noreferrer" className="underline decoration-ink-200">
                            {x.title}
                          </a>
                          <span className="hidden break-all text-ink-400 print:inline"> {x.url}</span>
                          {research.generatedBy === "sources" && <p className="mt-0.5 line-clamp-2 text-ink-500 print:line-clamp-none">{x.excerpt}</p>}
                        </li>
                      ))}
                  </ol>
                </div>
              ))}
          </div>
          <p className="text-[11px] text-ink-400">
            Summaries are AI-written from the linked pages and can be wrong. Open the sources before acting on them.
          </p>
        </div>
      )}
    </section>
  );
}
