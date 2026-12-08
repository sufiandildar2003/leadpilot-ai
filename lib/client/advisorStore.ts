import { emptyProfile, type BusinessProfile } from "../advisor/types";

const KEY = "leadpilot:advisor-profile";

/** Browser-only storage for this version. Wrapped because storage can be unavailable. */
export function loadProfile(): BusinessProfile | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BusinessProfile;
    return parsed?.v === 1 ? { ...emptyProfile(), ...parsed } : null;
  } catch {
    return null;
  }
}

export function saveProfile(p: BusinessProfile): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...p, updatedAt: new Date().toISOString() }));
  } catch {
    /* storage unavailable: the profile still works for this session */
  }
}

export function clearProfile(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** Lets owners back up their profile or move it to another device. */
export function downloadProfile(p: BusinessProfile): void {
  const blob = new Blob([JSON.stringify(p, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${(p.basics.businessName || "business").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-profile.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function readProfileFile(file: File): Promise<BusinessProfile> {
  const parsed = JSON.parse(await file.text()) as BusinessProfile;
  if (parsed?.v !== 1 || !parsed.basics) throw new Error("This file is not a LeadPilot business profile.");
  return { ...emptyProfile(), ...parsed };
}

/** FICTIONAL example so visitors can try the advisor without typing 20 minutes. */
export const EXAMPLE_PROFILE: BusinessProfile = {
  ...emptyProfile(),
  basics: {
    businessName: "Crumb & Co. Bakery",
    industry: "Home bakery / custom cakes",
    location: "Lahore, Pakistan",
    yearsInBusiness: "3",
    teamSize: "4",
    model: "B2C",
    links: "instagram.com/crumbandco (example)",
  },
  offer: {
    products: "Custom birthday and wedding cakes, cupcakes, brownies boxes, corporate gift boxes at Eid.",
    priceRange: "Rs 2,500 – Rs 25,000 per order",
    bestSeller: "Custom birthday cakes (about 60% of orders)",
    uniqueValue: "Fresh ingredients, custom designs, customers say the taste is better than big brands.",
  },
  customers: {
    target: "Mothers and young professionals in Lahore ordering for birthdays; some offices at Eid.",
    channels: ["Instagram", "WhatsApp", "Referrals / word of mouth"],
    complaints: "Late replies on WhatsApp, delivery sometimes late, prices seem high compared to bakeries.",
    repeatRate: "30%",
  },
  workflow: {
    steps: [
      { name: "Get found", howItWorks: "Post cake photos on Instagram 3–4 times a week; people DM or WhatsApp.", timeTaken: "" },
      { name: "Enquiry", howItWorks: "Owner replies personally on WhatsApp in the evening after baking.", timeTaken: "4–10 hours" },
      { name: "Quote / sale", howItWorks: "Price calculated manually per design; 50% advance by bank transfer.", timeTaken: "1 day" },
      { name: "Delivery", howItWorks: "Rider from a delivery app, booked by the owner on the day.", timeTaken: "" },
      { name: "Follow-up", howItWorks: "None.", timeTaken: "" },
    ],
    tools: "WhatsApp Business, Instagram, notebook for orders",
  },
  numbers: {
    currency: "PKR",
    leadsPerMonth: "180",
    salesPerMonth: "45",
    avgOrderValue: "6500",
    monthlyRevenue: "290000",
    monthlyCosts: "Ingredients 110k, staff 80k, packaging 20k, ads 15k",
    responseTimeHours: "6",
  },
  marketing: [
    { channel: "Instagram boosted posts", monthlySpend: "15000", result: "More followers, not sure about orders" },
    { channel: "Organic Instagram + WhatsApp status", monthlySpend: "0", result: "Most orders come from here" },
  ],
  competitors: [
    { name: "A popular Lahore cake chain", url: "", betterAt: "Online ordering website, fast delivery, fixed menu prices" },
  ],
  goals: {
    goal12Months: "Double monthly orders and open a small pickup point.",
    biggestProblems: "Too many enquiries that never order, owner is overloaded replying to messages, no time to plan marketing.",
    alreadyTried: "Boosted Instagram posts, a discount in Ramadan.",
  },
};

const REPORT_KEY = "leadpilot:advisor-report";

export function saveReport(report: unknown): void {
  try {
    window.localStorage.setItem(REPORT_KEY, JSON.stringify(report));
  } catch {
    /* storage unavailable */
  }
}

export function loadReport<T>(): T | null {
  try {
    const raw = window.localStorage.getItem(REPORT_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function clearReport(): void {
  try {
    window.localStorage.removeItem(REPORT_KEY);
  } catch {
    /* ignore */
  }
}

const CHECKINS_KEY = "leadpilot:advisor-checkins";

export function loadCheckIns<T>(): T[] {
  try {
    const raw = window.localStorage.getItem(CHECKINS_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? (list as T[]) : [];
  } catch {
    return [];
  }
}

export function saveCheckIns(list: unknown[]): void {
  try {
    window.localStorage.setItem(CHECKINS_KEY, JSON.stringify(list.slice(-36))); // three years of months
  } catch {
    /* storage unavailable */
  }
}

export function clearCheckIns(): void {
  try {
    window.localStorage.removeItem(CHECKINS_KEY);
  } catch {
    /* ignore */
  }
}

const CHAT_KEY = "leadpilot:advisor-chat";

export function loadChat<T>(): T[] {
  try {
    const raw = window.localStorage.getItem(CHAT_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? (list as T[]) : [];
  } catch {
    return [];
  }
}

export function saveChat(list: unknown[]): void {
  try {
    window.localStorage.setItem(CHAT_KEY, JSON.stringify(list.slice(-40)));
  } catch {
    /* storage unavailable */
  }
}

export function clearChat(): void {
  try {
    window.localStorage.removeItem(CHAT_KEY);
  } catch {
    /* ignore */
  }
}
