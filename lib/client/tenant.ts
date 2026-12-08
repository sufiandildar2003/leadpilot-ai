import type { TenantRef } from "../tenant/resolve";
import type { TenantSummary } from "../tenant/types";

export type CustomBusiness = { name: string; industry: string; leadGoal: string; knowledge: string };

const STORAGE_KEY = "leadpilot:custom-business";

export const EXAMPLE_BUSINESS: CustomBusiness = {
  name: "Chai Junction",
  industry: "Café and tea house",
  leadGoal: "book a table or an event",
  knowledge: `## Menu
We serve doodh patti, kashmiri chai, green tea and seasonal specials, plus parathas, sandwiches and desserts. Most items are under Rs 900.

## Opening hours
Open every day from 8am to 1am. Breakfast is served until 12pm.

## Events and bookings
We host birthdays and office get-togethers for up to 40 guests. Event packages start at Rs 1,500 per person. Bookings need a 30% advance.

## Location and parking
We are in F-7 Markaz, Islamabad, with free evening parking.`,
};

/** Browser storage can be unavailable (private mode, embedded previews), so never assume it works. */
export function loadCustomBusiness(): CustomBusiness | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CustomBusiness) : null;
  } catch {
    return null;
  }
}

export function saveCustomBusiness(b: CustomBusiness): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(b));
  } catch {
    /* storage unavailable: the business still works for this session */
  }
}

export function customSummary(b: CustomBusiness): TenantSummary {
  return {
    id: "custom",
    name: b.name,
    industry: b.industry,
    tagline: b.industry,
    assistantName: `${b.name} Assistant`,
    leadGoal: b.leadGoal,
    greeting: `Hi! I'm the assistant for ${b.name}. Ask me anything about us, or I can help you ${b.leadGoal}.`,
    suggestions: [],
    fictional: false,
    updatedAt: new Date().toISOString().slice(0, 10),
  };
}

export function customRef(b: CustomBusiness): TenantRef {
  return { type: "custom", ...b };
}

export function isValidCustom(b: CustomBusiness): boolean {
  return b.name.trim().length >= 2 && b.industry.trim().length >= 2 && b.leadGoal.trim().length >= 3 && b.knowledge.trim().length >= 80;
}
