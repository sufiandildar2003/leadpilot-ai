/** A business owner's profile for the Growth Advisor. Versioned for future migrations. */
export type BusinessProfile = {
  v: 1;
  updatedAt: string;
  basics: {
    businessName: string;
    industry: string;
    location: string;
    yearsInBusiness: string;
    teamSize: string;
    model: "B2C" | "B2B" | "Both" | "";
    links: string;
  };
  offer: {
    products: string;
    priceRange: string;
    bestSeller: string;
    uniqueValue: string;
  };
  customers: {
    target: string;
    channels: string[];
    complaints: string;
    repeatRate: string;
  };
  workflow: {
    steps: WorkflowStep[];
    tools: string;
  };
  numbers: {
    currency: string;
    leadsPerMonth: string;
    salesPerMonth: string;
    avgOrderValue: string;
    monthlyRevenue: string;
    monthlyCosts: string;
    responseTimeHours: string;
  };
  marketing: { channel: string; monthlySpend: string; result: string }[];
  competitors: { name: string; url: string; betterAt: string }[];
  goals: {
    goal12Months: string;
    biggestProblems: string;
    alreadyTried: string;
  };
  followUps: { question: string; answer: string }[];
};

export type WorkflowStep = { name: string; howItWorks: string; timeTaken: string };

export const CHANNELS = [
  "Referrals / word of mouth",
  "Instagram",
  "Facebook",
  "TikTok",
  "WhatsApp",
  "Google search / SEO",
  "Google Maps",
  "Paid ads",
  "Marketplace (Daraz, Amazon, Fiverr…)",
  "Walk-in / location",
  "LinkedIn",
  "Email",
] as const;

export const DEFAULT_WORKFLOW: WorkflowStep[] = [
  { name: "Get found", howItWorks: "", timeTaken: "" },
  { name: "Enquiry", howItWorks: "", timeTaken: "" },
  { name: "Quote / sale", howItWorks: "", timeTaken: "" },
  { name: "Delivery", howItWorks: "", timeTaken: "" },
  { name: "Follow-up", howItWorks: "", timeTaken: "" },
];

export function emptyProfile(): BusinessProfile {
  return {
    v: 1,
    updatedAt: new Date().toISOString(),
    basics: { businessName: "", industry: "", location: "", yearsInBusiness: "", teamSize: "", model: "", links: "" },
    offer: { products: "", priceRange: "", bestSeller: "", uniqueValue: "" },
    customers: { target: "", channels: [], complaints: "", repeatRate: "" },
    workflow: { steps: DEFAULT_WORKFLOW.map((s) => ({ ...s })), tools: "" },
    numbers: {
      currency: "PKR",
      leadsPerMonth: "",
      salesPerMonth: "",
      avgOrderValue: "",
      monthlyRevenue: "",
      monthlyCosts: "",
      responseTimeHours: "",
    },
    marketing: [{ channel: "", monthlySpend: "", result: "" }],
    competitors: [{ name: "", url: "", betterAt: "" }],
    goals: { goal12Months: "", biggestProblems: "", alreadyTried: "" },
    followUps: [],
  };
}

/** The sections of the guided form, in order. */
export const SECTIONS = [
  { id: "basics", title: "Business basics", hint: "Who you are and where you operate" },
  { id: "offer", title: "Your offer", hint: "What you sell and why people choose you" },
  { id: "customers", title: "Customers", hint: "Who buys and how they find you" },
  { id: "workflow", title: "Workflow", hint: "Every step from first contact to follow-up" },
  { id: "numbers", title: "Key numbers", hint: "Monthly averages. Estimates are fine" },
  { id: "marketing", title: "Marketing spend", hint: "Where your marketing money and time go" },
  { id: "competitors", title: "Competitors", hint: "Who else customers consider" },
  { id: "goals", title: "Goals & problems", hint: "Where you want to be and what's in the way" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];
