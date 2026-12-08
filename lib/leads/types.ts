export const TIMELINES = ["asap", "1-3 months", "exploring"] as const;
export type Timeline = (typeof TIMELINES)[number];

export type Lead = {
  name: string;
  email: string;
  phone?: string;
  company?: string;
  need: string;
  timeline?: Timeline;
};

export type LeadTier = "hot" | "warm" | "cold";

export type ScoredLead = Lead & {
  score: number;
  tier: LeadTier;
  reasons: string[];
  createdAt: string;
  /** Which business the lead belongs to. */
  business: { id: string; name: string };
  source: "leadpilot-chat";
};
