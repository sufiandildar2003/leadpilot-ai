import { z } from "zod";
import { TIMELINES } from "./types";

/**
 * Validates lead data produced by the LLM's `save_lead` tool call.
 * Never trust model output: everything is length-limited and type-checked.
 */
export const leadSchema = z.object({
  name: z.string().trim().min(2, "name is too short").max(80),
  email: z.string().trim().toLowerCase().email("invalid email").max(120),
  phone: z
    .string()
    .trim()
    .regex(/^[+()\d\s-]{7,20}$/, "invalid phone")
    .optional(),
  company: z.string().trim().max(120).optional(),
  need: z.string().trim().min(5, "describe the need").max(500),
  timeline: z.enum(TIMELINES).optional(),
});

export type LeadInput = z.infer<typeof leadSchema>;

/** JSON Schema given to the LLM so it knows exactly which arguments to send. */
export const saveLeadToolParameters = {
  type: "object",
  properties: {
    name: { type: "string", description: "Full name of the visitor" },
    email: { type: "string", description: "Email address" },
    phone: { type: "string", description: "Phone number, only if the visitor shared it" },
    company: { type: "string", description: "Company or organisation name, if shared" },
    need: { type: "string", description: "One-sentence summary of what they want" },
    timeline: { type: "string", enum: [...TIMELINES], description: "When they want to start" },
  },
  required: ["name", "email", "need"],
  additionalProperties: false,
} as const;
