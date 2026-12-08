import { z } from "zod";

const num = z.number().min(-1e12).max(1e12).nullable();
const t = (max: number) => z.string().max(max);

export const checkInSchema = z.object({
  v: z.literal(1),
  id: t(40),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  createdAt: t(40),
  baseline: z.boolean().optional(),
  input: z.object({
    month: t(7),
    leadsPerMonth: t(40),
    salesPerMonth: t(40),
    avgOrderValue: t(40),
    monthlyRevenue: t(40),
    monthlyCosts: t(500),
    repeatRate: t(40),
    responseTimeHours: t(40),
    whatChanged: t(1000),
  }),
  metrics: z.object({
    leads: num,
    sales: num,
    conversionRate: num,
    replyHours: num,
    repeatRate: num,
    avgOrderValue: num,
    revenue: num,
    costs: num,
    margin: num,
  }),
  overall: num,
  areas: z.record(z.string(), num),
  actionsDone: z.array(t(60)).max(20),
});

/** Last few months of check-ins plus plan progress, sent from the browser for the summary. */
export const checkInSummaryRequestSchema = z.object({
  history: z.array(checkInSchema).min(2).max(7),
  currency: t(10).default(""),
  plan: z
    .object({
      actions: z
        .array(
          z.object({
            id: t(60),
            phase: z.union([z.literal(30), z.literal(60), z.literal(90)]),
            title: t(120),
            reasons: z.array(z.object({ ref: t(40), label: t(300) })).max(10),
            done: z.boolean().optional(),
            doneAt: t(40).optional(),
          }),
        )
        .max(12),
    })
    .optional(),
});
