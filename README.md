# LeadPilot AI

**AI that helps any business win customers and grow. Two tools in one open-source Next.js project:**

- **Website Assistant:** answers visitors from the business's own information with cited sources, turns interested visitors into scored leads that flow into n8n automation, and studies every conversation to show which topics are rising.
- **Growth Advisor (`/advisor`):** the owner describes their business and workflow and gets a scored Health Report, live competitor and trend research, a 30/60/90-day plan, monthly progress tracking and an AI advisor chat that knows their numbers.

![Next.js](https://img.shields.io/badge/Next.js_16-black?logo=next.js) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![Tailwind](https://img.shields.io/badge/Tailwind_4-06B6D4?logo=tailwindcss&logoColor=white) ![n8n](https://img.shields.io/badge/n8n-EA4B71?logo=n8n&logoColor=white) ![Vitest](https://img.shields.io/badge/tested_with-Vitest-6E9F18?logo=vitest&logoColor=white)

**Live demo:** _add your Vercel URL here_ · **Growth Advisor demo:** `/advisor?demo=1` · **Insights:** `/insights` · every demo business is fictional

<!-- Add a screenshot or GIF: docs/demo.gif -->

---

## What it does

| Visitor asks… | LeadPilot… |
|---|---|
| "How much does billing cost?" | Retrieves the pricing docs and streams a grounded answer citing **[1]** |
| "Do you support athenahealth?" | Answers from the onboarding docs, and says "I don't know" when the docs don't cover it |
| "I'd like a free audit" | Collects name, email and need, then calls the **`save_lead` tool** |
| *(behind the scenes)* | Validates the lead with **Zod**, scores it **hot / warm / cold**, sends it to a **signed n8n webhook** (Google Sheets + Gmail alert) and optionally emails sales via **Resend** |

No API key? It runs in **demo mode**, with the same retrieval and lead pipeline and templated answers, so the live demo never breaks and costs nothing.

### Works for any business
- **5 demo businesses:** medical billing, dental clinic, real estate, catering and a web agency (all fictional).
- **"Your business" builder:** enter a name, industry and visitor goal ("book a table", "get a quote"), paste FAQs or website text, and the assistant works instantly. No code, no database. Text with `## Headings` is split into topics; plain text is split into paragraph groups.

### Learns over time: the insights dashboard (`/insights`)
Every question is stored as a privacy-safe event (emails, phone numbers and names are redacted first) and compared period over period:

| Insight | What it tells the business |
|---|---|
| **Rising topics** | What customers ask about more than before (e.g. "telehealth" 4 → 15). Early signals of changing demand |
| **Knowledge gaps** | Repeated questions the assistant couldn't answer, grouped by topic. **Rising gaps are flagged as urgent** |
| **Trend report** | An AI-written analysis with recommended actions, plus draft FAQ answers with every unknown fact marked `[CONFIRM: …]` (rule-based report when no LLM key) |
| **Rates & freshness** | Answer rate, lead rate, daily volume, and a warning when the knowledge base hasn't been reviewed in 180+ days |

Demo businesses show realistic, clearly labelled **sample data**, so the dashboard is explorable from day one.

### Built to last
- **Any AI provider:** a plain OpenAI-compatible client, so new models are switched in with one setting.
- **Automatic model fallback:** if the main model is retired, renamed or overloaded (400/404/410/429/5xx), `LLM_FALLBACK_MODEL` takes over.
- **Multilingual:** replies in the visitor's language (English, Urdu, Roman Urdu…).
- **Pluggable storage:** the `EventStore` interface ships with in-memory and Upstash Redis (REST) stores; add Postgres later without touching analytics.
- **Versioned events** (`v: 1`), so future releases can migrate old analytics instead of losing them.

## Growth Advisor (`/advisor`)

For owners who don't want a chatbot: they want to know what's wrong with their business and what to do next.

| Step | What the owner gets |
|---|---|
| **1. Profile** | A guided 8-section form (offer, customers, workflow, numbers, marketing, competitors, goals) plus 3–5 AI follow-up questions. Understands "15k", "2 lac", "1.5 lakh". |
| **2. Health Report** | Six area scores. Sales, retention and finances are *calculated* from their numbers; offer, marketing and operations are *judged by AI* with evidence. Also strengths, mistakes with fixes, the workflow bottleneck and "money left on the table" estimates with stated assumptions. PDF export. |
| **3. Market research** | Live [Tavily](https://tavily.com) search of their listed competitors, top local competitors, industry trends and best practices. Every AI claim must cite a real source `[S3]`; uncited claims are removed in code. |
| **4. Growth plan** | A 30/60/90-day checklist. Each action links to the finding it fixes, shows effort and cost, has steps and a ready-to-send message template. Money impact comes only from the report's own estimates. |
| **5. Monthly check-ins** | A 2-minute numbers form. Trend charts, score history, "plan vs results" (correlation, never claimed as causation) and an AI month-in-review. A banner appears after 30 days. |
| **6. Advisor chat** | A side panel that knows the profile, report, research, plan and check-ins. It searches the web when needed (`[W1]`, budget-limited) and can propose new plan actions the owner adds with one click. |

**Privacy by design:** the profile, report, plan, check-ins and chat live in the owner's browser (`localStorage`), with export/import as JSON. The server is stateless for the advisor. Web research only sends the industry, city and competitor names, never the owner's numbers.

Press **"Try the full demo"** (or open `/advisor?demo=1`) to load a fictional bakery with a report, a plan in progress and three months of check-ins. It uses the same rule engines as real users and no invented research.

Deeper design notes: [`docs/growth-advisor.md`](docs/growth-advisor.md).

## Architecture

```mermaid
flowchart LR
  U[Visitor] -->|message| W[ChatWidget<br/>React 19]
  W -->|POST /api/chat| R[Route handler<br/>Zod + rate limit]
  R --> K[BM25 retrieval<br/>knowledge base]
  K --> P[System prompt<br/>numbered context]
  P --> L[LLM<br/>OpenAI-compatible, streaming]
  L -->|tool call: save_lead| T[Validate → score lead]
  T --> N[n8n webhook<br/>HMAC signed]
  T --> E[Resend email]
  N --> S[(Google Sheets)]
  N --> G[Gmail alert<br/>hot leads]
  L -->|NDJSON stream| W
  R -->|redacted event| I[(Event store<br/>memory / Upstash)]
  I --> A[Insights engine<br/>trends · gaps · freshness]
  A --> D[/insights dashboard<br/>+ AI trend report/]
```

**One turn, step by step**

1. **Retrieve.** The last few user messages are matched against the knowledge base with **Okapi BM25** (`lib/kb/bm25.ts`). Documents are split by heading so every chunk is one topic.
2. **Ground.** The top chunks go into the system prompt as `[1]`, `[2]`, `[3]`. The rules forbid invented prices or policies, block requests for patient health data and resist prompt injection.
3. **Stream.** `lib/llm/openai.ts` calls any OpenAI-compatible API with `stream: true`, parses Server-Sent Events by hand (`lib/llm/sse.ts`) and reassembles tool-call fragments.
4. **Act.** If the model calls `save_lead`, the arguments are validated with Zod. Invalid data goes back to the model so it can ask the visitor to fix it.
5. **Automate.** Valid leads are scored with transparent rules (`lib/leads/score.ts`), signed with HMAC-SHA256 and posted to n8n.
6. **Render.** The browser reads a typed NDJSON event stream (`meta`, `sources`, `text`, `lead`, `error`, `done`) and shows live text, citation badges, sources and a lead-captured badge.

## Tech stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
- **AI:** RAG with BM25, streaming chat completions, function and tool calling, prompt design for grounding and safety
- **Backend:** Route handlers, NDJSON streaming, Zod validation, sliding-window rate limiting, security headers
- **Automation:** n8n (webhook → HMAC verification → Google Sheets → conditional Gmail alert), Resend
- **Analytics:** Period-over-period trend detection, co-occurrence topic merging, knowledge-gap clustering, PII redaction, LLM-generated reports
- **Research:** Tavily search + extract, source dedupe, citation enforcement
- **Quality:** Vitest unit tests (retrieval, SSE parsing, tool-call merging, model fallback, scoring, validation, rate limiting, PII redaction, trend detection, advisor scoring, research citations, plan validation, check-ins, advisor agent), GitHub Actions CI

## Run it locally

```bash
git clone https://github.com/sufiandildar2003/leadpilot-ai.git
cd leadpilot-ai
npm install
cp .env.example .env.local   # optional: add a free Groq key for live AI
npm run dev                  # http://localhost:3000
npm test                     # run the test suite
```

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `LLM_API_KEY` | No | Enables live AI. Without it, demo mode runs. Free key: [console.groq.com](https://console.groq.com/keys) |
| `LLM_BASE_URL` | No | Any OpenAI-compatible endpoint (default: Groq) |
| `LLM_MODEL` | No | Model id (default: `llama-3.3-70b-versatile`) |
| `N8N_WEBHOOK_URL` | No | n8n webhook that receives leads, see [`automation/README.md`](automation/README.md) |
| `WEBHOOK_SECRET` | No | Shared secret for the HMAC signature header |
| `RESEND_API_KEY`, `LEAD_ALERT_EMAIL` | No | Instant email alert for every lead |
| `LLM_FALLBACK_MODEL` | No | Backup model if the main one fails or is retired |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | No | Persistent analytics (free tier). Without them, analytics are in-memory |
| `INSIGHTS_KEY` | No | Protects `/api/insights`; open the dashboard as `/insights?key=…` |
| `INSIGHTS_SAMPLE_DATA` | No | `false` hides sample analytics on demo businesses |
| `TAVILY_API_KEY` | No | Growth Advisor market research and live search in the advisor chat. Free monthly credits: [app.tavily.com](https://app.tavily.com) (~8 credits per research run) |

## Deploy

1. Push the repo to GitHub.
2. Import it on [vercel.com/new](https://vercel.com/new) and add `LLM_API_KEY` in *Environment Variables*.
3. Deploy, then check `/api/health` to confirm the mode and automation status.

## Project structure

```
app/
  page.tsx               Landing page + business playground
  advisor/page.tsx       Growth Advisor
  insights/page.tsx      Insights dashboard
  api/chat/route.ts      Streaming chat endpoint (validation, rate limit, NDJSON, analytics)
  api/insights/route.ts  Insights + trend report endpoint
  api/health/route.ts    Health and config check
  api/advisor/*          followups · report · research · plan · checkin · chat
components/
  Playground.tsx         Business switcher + "Your business" builder
  ChatWidget.tsx         Chat UI: streaming text, citations, sources, lead badge
  InsightsDashboard.tsx  KPIs, daily chart, rising topics, gaps, trend report
  advisor/               Profile wizard, report, research, plan, progress charts, advisor chat
lib/
  advisor/               Growth Advisor: metrics, scoring, leaks, report, research/, plan/, checkins/, chat/, demo
  tenant/                Business config: presets, custom builder, validation
  kb/                    Chunking + per-business BM25 search
  insights/              Event store, PII redaction, trend analysis, reports, sample data
  llm/                   OpenAI-compatible streaming client + SSE parser
  leads/                 Zod schema, scoring, webhook/email dispatch
  agent.ts               Retrieve → stream → tool call → confirm loop
  demo.ts                No-API-key demo mode
  prompt.ts              Grounded system prompt
  ratelimit.ts           Sliding-window limiter
automation/              n8n workflow + setup guide
tests/                   Vitest suites
```

## Design decisions

- **BM25 instead of embeddings.** For a few dozen documents, keyword search is fast, free and explainable, with no vector database or embedding calls. The `retrieve()` interface is the seam for swapping in embeddings and pgvector when the corpus grows.
- **No AI SDK.** Raw `fetch` plus a small SSE parser works with any OpenAI-compatible provider (Groq, OpenAI, OpenRouter, Ollama) and keeps the streaming and tool-call logic visible and testable.
- **Never trust model output.** Tool arguments are validated with Zod and errors go back to the model. The UI only shows "lead captured" after the tool really succeeds.
- **Transparent scoring.** Rule-based scores come with human-readable reasons, so sales can see why a lead is hot.
- **Trends compare equal periods.** Topics are measured against the previous 7 or 30 days, with smoothing so brand-new topics don't divide by zero. Words that always appear together are merged into one topic, and price words are excluded because every business gets them.
- **Honest AI reports.** The trend report gets only aggregated numbers (never raw conversations), and draft answers mark unknown facts as `[CONFIRM: …]` instead of inventing them.
- **AI is checked, not trusted.** In the Growth Advisor, the AI can only cite research sources that exist, only reference findings that exist, and never sets money figures: those come from formulas with visible assumptions. Anything that fails validation is dropped or replaced by the rule-based version, so every feature also works without an AI key.
- **Paid APIs are budgeted.** Research is capped at ~8 Tavily credits per run; chat search is limited per reply, per chat and per hour on the server.
- **Known limits.** The rate limiter and default event store are in-memory per server instance (use Upstash at scale). Custom businesses live in the visitor's browser (accounts are on the roadmap), and keyword retrieval works best when the knowledge base and questions share a language.

## Roadmap

- [ ] Embeddable `<script>` widget so any website can add its assistant
- [ ] Import knowledge from a website URL, with scheduled re-sync to keep it fresh
- [ ] Embeddings + pgvector retrieval for large and multilingual knowledge bases
- [ ] Weekly trend report by email (n8n schedule → `/api/insights`)
- [ ] Evaluation set to measure answer accuracy and refusal behaviour across model upgrades
- [ ] Accounts and multi-user dashboards (Postgres store), so Growth Advisor data syncs across devices
- [ ] Industry benchmarks from anonymised, opt-in advisor data
- [ ] Email or WhatsApp check-in reminders (n8n schedule)

## Author

**Sufian Dildar**, AI-assisted full-stack developer (Next.js · React · TypeScript · n8n)
[GitHub](https://github.com/sufiandildar2003) · [LinkedIn](https://www.linkedin.com/in/sufian-dildar) · sufiandildar2003@gmail.com

Built with AI-assisted development (Claude Code), with every change reviewed and covered by tests. MIT licensed.
