import { z } from "zod";

/** Validates what a business owner fills in on the "Your business" form. */
export const customTenantSchema = z.object({
  name: z.string().trim().min(2).max(80),
  industry: z.string().trim().min(2).max(60),
  leadGoal: z.string().trim().min(3).max(80),
  knowledge: z.string().trim().min(80, "add at least a few sentences about the business").max(20_000),
});
