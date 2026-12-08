# Growth Advisor: design notes

The Growth Advisor turns what an owner knows about their business into a scored diagnosis, a plan and a way to track progress. Its main rule is to **calculate what can be calculated, let AI judge only what needs judgement, and validate everything the AI returns.**

```mermaid
flowchart TD
  P[Profile wizard<br/>8 sections + AI follow-ups] -->|localStorage| B[(Browser)]
  P --> M[metrics.ts<br/>parse '15k', '2 lac'…]
  M --> S[scoring.ts<br/>sales · retention · finances = formulas]
  M --> L[leaks.ts<br/>bottleneck + money left on the table]
  S --> R[report.ts<br/>AI judges offer · marketing · operations<br/>+ evidence-based strengths/mistakes]
  L --> R
  R --> X[research/<br/>Tavily search + extract → S1..Sn<br/>AI synthesis, uncited claims dropped]
  R --> G[plan/<br/>30/60/90 actions linked to M#, L#, B, S#]
  X --> G
  G --> C[checkins/<br/>monthly numbers → charts, score history,<br/>plan vs results, month review]
  R & X & G & C --> A[chat/<br/>brief + tools: web_search, suggest_plan_action]
  A -->|Add to plan| G
```

## Modules (`lib/advisor/`)

| Module | Responsibility | AI? |
|---|---|---|
| `types.ts`, `schema.ts` | Versioned `BusinessProfile` (v1) and its length-limited Zod schema | – |
| `completeness.ts`, `followups.ts` | Section completion, rule-based and AI follow-up questions | optional |
| `metrics.ts` | Parses owner-written numbers ("Rs 6,500", "1.5 lakh", "30%") into metrics, and lists what's missing | – |
| `scoring.ts` | Six areas; three are pure formulas on the owner's numbers | – |
| `leaks.ts` | Workflow bottleneck and conservative revenue-leak estimates, each with its assumptions | – |
| `report.ts` | `HealthReport` v1. The AI may explain calculated areas but not change them | yes, with rules fallback |
| `research/` | `plan.ts` builds ≤8 searches (no owner numbers); `tavily.ts` client; `index.ts` dedupes sources and enforces citations | yes, with sources-only fallback |
| `plan/` | Action library (13 generic actions), AI plan validation, progress carry-over, chat additions | yes, with rules fallback |
| `checkins/` | Monthly entries (report = month 0), comparisons, plan-vs-results, summaries | optional |
| `chat/` | Context brief (≤14k chars), tool-calling agent, suggestion validation, search budget | yes |
| `demo.ts` | Sample workspace built with the same engines | – |

## Guardrails against hallucination

1. **Money is never AI-generated.** Leak estimates are formulas with listed assumptions. Plan actions can only point to a leak (`L1`); the amount is copied from it. AI impact notes containing digits are replaced.
2. **Citations are enforced in code.** Research items and plan actions must cite ids that exist (`S#`, `M#`, `L#`, `B`). Otherwise they're dropped (`validCitations`, `sanitizePlanActions`).
3. **Correlation, not causation.** "Plan vs results" compares the number an action targets before and after it was ticked, and says so in the UI.
4. **Untrusted text stays data.** Web pages, owner notes and search results are labelled as data in every prompt, and the prompts tell the model to ignore instructions inside them.
5. **Every AI feature has a non-AI fallback**, so a model outage or a missing key never breaks the page.

## Cost control

| Feature | Cost per use | Limits |
|---|---|---|
| Market research | ~8 Tavily credits (basic search = 1, extract = 1 per 5 URLs) + 1 LLM call | 2 runs/min per IP |
| Growth plan | 1 LLM call | 4/min per IP |
| Check-in review | 1 small LLM call | 6/min per IP |
| Advisor chat | 1–4 LLM calls per reply | 15 msgs/min, ≤2 searches per reply, ≤5 per chat, ≤10 per hour per IP |

## Storage

All advisor data lives in `localStorage` under `leadpilot:advisor-*` keys: the profile, the report (with `research` and `plan` inside), the check-ins (last 36 months) and the chat (last 40 messages). Profiles can be exported and imported as JSON. A future accounts feature can move these to a database without changing the engines, because they're pure functions over these types.
