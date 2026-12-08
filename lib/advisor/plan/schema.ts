import { z } from "zod";

const t = (max: number) => z.string().max(max);
const cites = z.array(t(8)).max(10);

/**
 * The parts of a Health Report the plan builder reads. The report comes from
 * the owner's browser, so every field is checked and length-limited.
 */
export const reportForPlanSchema = z.object({
  v: z.literal(1),
  generatedAt: t(40),
  generatedBy: z.enum(["ai", "rules"]),
  businessName: t(100),
  summary: t(1000),
  overall: z.number().nullable(),
  currency: t(10),
  areas: z
    .array(
      z.object({
        id: z.enum(["offer", "marketing", "sales", "operations", "retention", "finances"]),
        label: t(40),
        score: z.number().min(0).max(100).nullable(),
        source: z.enum(["calculated", "ai", "rules"]),
        confidence: z.enum(["high", "medium", "low"]),
        reason: t(600),
        signals: z.array(z.object({ text: t(400), positive: z.boolean() })).max(20),
      }),
    )
    .max(6),
  strengths: z.array(z.object({ title: t(300), evidence: t(1500) })).max(8),
  mistakes: z
    .array(z.object({ title: t(300), evidence: t(1500), impact: z.enum(["high", "medium", "low"]), fix: t(1500) }))
    .max(8),
  workflow: z.object({
    steps: z.array(t(60)).max(12),
    bottleneck: z.object({ stepIndex: z.number().int().min(0).max(11), reason: t(400) }).nullable(),
  }),
  leaks: z
    .array(z.object({ title: t(120), monthlyAmount: z.number().min(0).max(1e12), assumptions: z.array(t(400)).max(5) }))
    .max(5),
  metrics: z.record(z.string(), z.unknown()),
  research: z
    .object({
      sources: z
        .array(z.object({ id: t(8), kind: z.enum(["competitor", "local", "trend", "practice"]), title: t(200), url: t(500), excerpt: t(1500) }).passthrough())
        .max(20),
      competitors: z.array(z.object({ name: t(80), whatTheyDo: t(500), doBetter: t(500), citations: cites }).passthrough()).max(6),
      bestPractices: z.array(z.object({ practice: t(500), howToApply: t(500), citations: cites })).max(5),
      opportunities: z.array(z.object({ idea: t(500), firstStep: t(500), citations: cites })).max(4),
    })
    .passthrough()
    .optional(),
  plan: z
    .object({
      generatedAt: t(40),
      actions: z
        .array(
          z
            .object({
              id: t(60),
              phase: z.union([z.literal(30), z.literal(60), z.literal(90)]),
              title: t(120),
              done: z.boolean().optional(),
              doneAt: t(40).optional(),
            })
            .passthrough(),
        )
        .max(30),
    })
    .passthrough()
    .optional(),
});
