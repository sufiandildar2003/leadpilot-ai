import { z } from "zod";
import { SECTIONS } from "./types";

const s = (max: number) => z.string().max(max).default("");

/** Server-side validation of a profile sent from the browser. Every field is length-limited. */
export const profileSchema = z.object({
  v: z.literal(1),
  updatedAt: z.string().max(40),
  basics: z.object({
    businessName: s(100),
    industry: s(100),
    location: s(120),
    yearsInBusiness: s(20),
    teamSize: s(20),
    model: z.enum(["B2C", "B2B", "Both", ""]).default(""),
    links: s(500),
  }),
  offer: z.object({ products: s(2000), priceRange: s(300), bestSeller: s(300), uniqueValue: s(1000) }),
  customers: z.object({
    target: s(1000),
    channels: z.array(z.string().max(60)).max(20).default([]),
    complaints: s(1000),
    repeatRate: s(40),
  }),
  workflow: z.object({
    steps: z.array(z.object({ name: s(60), howItWorks: s(800), timeTaken: s(60) })).max(12),
    tools: s(500),
  }),
  numbers: z.object({
    currency: s(10),
    leadsPerMonth: s(20),
    salesPerMonth: s(20),
    avgOrderValue: s(30),
    monthlyRevenue: s(30),
    monthlyCosts: s(300),
    responseTimeHours: s(20),
  }),
  marketing: z.array(z.object({ channel: s(80), monthlySpend: s(30), result: s(300) })).max(12),
  competitors: z.array(z.object({ name: s(100), url: s(300), betterAt: s(500) })).max(8),
  goals: z.object({ goal12Months: s(1000), biggestProblems: s(2000), alreadyTried: s(1500) }),
  followUps: z.array(z.object({ question: s(300), answer: s(1500) })).max(8),
});

export const SECTION_IDS = SECTIONS.map((sec) => sec.id);
