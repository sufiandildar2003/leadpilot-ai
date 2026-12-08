import Link from "next/link";
import Playground from "@/components/Playground";
import { PRESETS } from "@/lib/tenant/presets";
import { summarize } from "@/lib/tenant/types";

const REPO_URL = "https://github.com/sufiandildar2003/leadpilot-ai";

const PIPELINE = [
  {
    step: "01",
    title: "Retrieve",
    body: "The question is matched against the company's docs with BM25 search. The top sections go into the prompt, numbered for citations.",
  },
  {
    step: "02",
    title: "Answer",
    body: "An LLM streams a grounded answer token by token, citing sources like [1]. Rules block invented prices and requests for patient data.",
  },
  {
    step: "03",
    title: "Capture",
    body: "When a visitor asks for a call or audit, the model calls the save_lead tool. Zod validates every field before anything is stored.",
  },
  {
    step: "04",
    title: "Automate",
    body: "Leads are scored hot / warm / cold and sent to a signed n8n webhook (Google Sheets + alerts), plus an optional instant email via Resend.",
  },
  {
    step: "05",
    title: "Learn",
    body: "Every question feeds the insights engine: rising topics, unanswered questions and AI trend reports show how customer demand is changing.",
  },
  {
    step: "06",
    title: "Adapt",
    body: "Swap AI models with one setting, a backup model takes over if one is retired, and visitors get replies in their own language.",
  },
];

const STACK = [
  ["Frontend", "Next.js 16 App Router · React 19 · TypeScript · Tailwind CSS 4"],
  ["AI", "OpenAI-compatible streaming (Groq / OpenAI / OpenRouter) · tool calling · RAG with citations"],
  ["Backend", "Route handlers · NDJSON streaming · Zod validation · rate limiting"],
  ["Multi-business", "5 demo businesses + build an assistant for any business by pasting its info, with no code"],
  ["Growth Advisor", "Guided business profile · hybrid scoring (formulas + AI) · money-leak estimates · Tavily research with enforced citations · 30/60/90 plan · monthly check-ins with charts · tool-calling advisor chat"],
  ["Insights", "Trend detection (rising and declining topics) · knowledge-gap clustering · AI trend reports · freshness alerts"],
  ["Automation", "n8n workflow (webhook → HMAC check → Google Sheets → alerts) · Resend email"],
  ["Future-proof", "Provider-agnostic LLM layer · automatic model fallback · pluggable storage (memory / Upstash Redis) · versioned analytics events"],
  ["Trust", "AI may only cite real sources and use the owner's own numbers · prompt-injection rules · rate limits on paid APIs · owner data stays in the browser"],
  ["Quality", "Vitest unit tests (70+) · GitHub Actions CI · demo modes that work with no API key"],
];

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="grid-backdrop pointer-events-none absolute inset-x-0 top-0 h-[720px]" />

      <nav className="relative mx-auto flex max-w-6xl items-center justify-between gap-3 px-6 py-6">
        <span className="font-mono text-sm font-semibold tracking-tight">
          lead<span className="text-signal-500">pilot</span>.ai
        </span>
        <div className="flex items-center gap-2">
          <Link
            href="/advisor"
            className="rounded-full border border-signal-500 bg-white px-3 py-2 text-sm font-medium text-signal-800 transition hover:bg-signal-50 sm:px-4"
          >
            Growth Advisor
          </Link>
          <Link
            href="/insights"
            className="rounded-full bg-ink-950 px-3 py-2 text-sm font-medium text-white transition hover:bg-ink-800 sm:px-4"
          >
            Insights<span className="hidden sm:inline"> dashboard</span>
          </Link>
          <a
            href={REPO_URL}
            className="hidden rounded-full border border-ink-200 bg-white px-4 py-2 text-sm font-medium text-ink-800 transition hover:border-ink-400 sm:inline-block"
          >
            GitHub →
          </a>
        </div>
      </nav>

      <section className="relative mx-auto max-w-6xl px-6 pb-12 pt-4">
        <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-signal-300/60 bg-signal-50 px-3 py-1 font-mono text-xs text-signal-800">
          open-source · any business · RAG · tool calling · n8n · live research
        </p>
        <h1 className="max-w-3xl text-4xl font-extrabold leading-[1.08] tracking-tight text-ink-950 sm:text-5xl">
          AI that helps <span className="text-signal-500">any business</span> win customers and grow.
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-500">
          Two tools in one project: an assistant that answers a business&apos;s website visitors and captures leads, and an
          advisor that studies how the business works and shows the owner how to grow.
        </p>

        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <article className="rounded-3xl border border-ink-200 bg-white/90 p-6 backdrop-blur">
            <p className="font-mono text-xs text-signal-500">for website visitors</p>
            <h2 className="mt-1 text-xl font-bold text-ink-950">Website Assistant</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-500">
              Answers from the business&apos;s own information with cited sources, captures and scores leads, sends them into n8n
              automation, and tracks which customer questions are rising.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <a href="#assistant" className="rounded-full bg-ink-950 px-4 py-2 text-sm font-semibold text-white hover:bg-ink-800">
                Try the assistant ↓
              </a>
              <Link href="/insights" className="rounded-full border border-ink-200 px-4 py-2 text-sm font-medium text-ink-800 hover:border-ink-400">
                See insights
              </Link>
            </div>
          </article>
          <article className="rounded-3xl border border-signal-300 bg-signal-50/70 p-6 backdrop-blur">
            <p className="font-mono text-xs text-signal-800">for business owners</p>
            <h2 className="mt-1 text-xl font-bold text-ink-950">Growth Advisor</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-600">
              Describe your business and workflow. Get a scored Health Report, live competitor and trend research, a 30/60/90-day
              plan, monthly progress tracking and an AI advisor that knows your numbers.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/advisor?demo=1" className="rounded-full bg-signal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-signal-700">
                Open the demo
              </Link>
              <Link href="/advisor" className="rounded-full border border-signal-500 bg-white px-4 py-2 text-sm font-medium text-signal-800 hover:bg-signal-50">
                Analyze my business
              </Link>
            </div>
          </article>
        </div>
      </section>

      <section id="assistant" className="relative mx-auto grid max-w-6xl scroll-mt-6 items-start gap-12 px-6 pb-20 pt-6 lg:grid-cols-[1fr_460px]">
        <div className="pt-2">
          <h2 className="text-2xl font-bold tracking-tight text-ink-950">Website Assistant: how it works</h2>
          <p className="mt-3 max-w-lg text-ink-500">
            Pick a demo business on the right (all fictional) or create one for your own business. Request a booking or quote
            with a made-up name and email to watch a lead get captured.
          </p>

          <div className="mt-10 grid gap-3 sm:grid-cols-2">
            {PIPELINE.map((p) => (
              <article key={p.step} className="rounded-2xl border border-ink-200 bg-white/80 p-5 backdrop-blur">
                <p className="font-mono text-xs text-signal-500">{p.step}</p>
                <h3 className="mt-1 font-semibold text-ink-950">{p.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{p.body}</p>
              </article>
            ))}
          </div>
        </div>

        <div className="lg:sticky lg:top-6">
          <Playground presets={PRESETS.map(summarize)} />
        </div>
      </section>

      <section className="border-t border-ink-200 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="text-2xl font-bold tracking-tight text-ink-950">What&apos;s inside</h2>
          <dl className="mt-8 divide-y divide-ink-100">
            {STACK.map(([k, v]) => (
              <div key={k} className="grid gap-1 py-4 sm:grid-cols-[180px_1fr]">
                <dt className="font-mono text-sm text-ink-400">{k}</dt>
                <dd className="text-ink-800">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <footer className="bg-ink-950 text-ink-300">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-10 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p>
            Built by <span className="font-semibold text-white">Sufian Dildar</span>, AI-assisted full-stack developer.
          </p>
          <div className="flex gap-5">
            <a className="hover:text-white" href="https://github.com/sufiandildar2003">
              GitHub
            </a>
            <a className="hover:text-white" href="https://www.linkedin.com/in/sufian-dildar">
              LinkedIn
            </a>
            <a className="hover:text-white" href="mailto:sufiandildar2003@gmail.com">
              Email
            </a>
          </div>
        </div>
      </footer>
    </main>
  );
}
