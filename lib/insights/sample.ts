import { keywords } from "./text";
import type { ConversationEvent } from "./types";

/**
 * Generates realistic SAMPLE traffic for the demo businesses, so a visitor can
 * see the insights dashboard working before any real conversations exist.
 * Always flagged `sample: true` and never written to storage.
 */

type Topic = {
  questions: string[];
  answered: boolean;
  /** Average questions per day 60 days ago. */
  base: number;
  /** Multiplier reached by today (2 = demand doubled over 60 days). */
  trend: number;
  leadRate?: number;
};

const TOPICS: Record<string, Topic[]> = {
  "aurora-billing": [
    { questions: ["How much does billing cost?", "What percentage of collections do you charge?", "Is there a setup fee?"], answered: true, base: 1.2, trend: 1 },
    { questions: ["Do you bill for telehealth visits?", "Can you handle telehealth billing codes?", "Do you support telehealth and remote monitoring billing?"], answered: false, base: 0.15, trend: 5 },
    { questions: ["Do you use AI to prevent claim denials?", "Is your claim scrubbing automated with AI?"], answered: false, base: 0.1, trend: 6 },
    { questions: ["Do you work with athenahealth?", "Can you work inside eClinicalWorks?", "Do you support Tebra?"], answered: true, base: 0.6, trend: 1.2 },
    { questions: ["Are you HIPAA compliant?", "Will you sign a BAA?"], answered: true, base: 0.5, trend: 0.9 },
    { questions: ["How long does credentialing take?"], answered: true, base: 0.3, trend: 0.5 },
    { questions: ["I'd like a free billing audit", "Can I book a discovery call?"], answered: true, base: 0.4, trend: 1.4, leadRate: 0.6 },
  ],
  "brightsmile-dental": [
    { questions: ["How much is teeth whitening?", "Do you do whitening kits?"], answered: true, base: 0.9, trend: 1 },
    { questions: ["How much do clear aligners cost?", "Do you offer aligners on monthly payments?"], answered: true, base: 0.3, trend: 3 },
    { questions: ["Do you offer sedation for anxious patients?", "Is IV sedation available?"], answered: false, base: 0.1, trend: 5 },
    { questions: ["Do you treat children?", "Is there a dentist for children?"], answered: false, base: 0.3, trend: 1.3 },
    { questions: ["Are you open on Saturday?", "What are your opening hours?"], answered: true, base: 0.7, trend: 1 },
    { questions: ["I want to book a check-up", "Can I book an emergency appointment?"], answered: true, base: 0.5, trend: 1.2, leadRate: 0.7 },
  ],
  "keystone-realty": [
    { questions: ["What are your selling fees?", "How much commission do you charge?"], answered: true, base: 0.8, trend: 1 },
    { questions: ["Do you offer virtual tours?", "Can I do a virtual tour of the property?"], answered: false, base: 0.1, trend: 6 },
    { questions: ["What are current mortgage rates?", "Can you help with mortgage rates?"], answered: false, base: 0.3, trend: 2.5 },
    { questions: ["Do you manage rentals?", "What does full management cost?"], answered: true, base: 0.6, trend: 1.5 },
    { questions: ["I want a free valuation", "Can you value my home?"], answered: true, base: 0.4, trend: 1.1, leadRate: 0.65 },
  ],
  "saffron-catering": [
    { questions: ["What is the price per guest?", "How much is a buffet menu?"], answered: true, base: 1, trend: 1 },
    { questions: ["Do you have vegan menus?", "Is there a fully plant-based menu?"], answered: true, base: 0.2, trend: 3.5 },
    { questions: ["Do you use eco-friendly packaging?", "Is your packaging zero-waste?"], answered: false, base: 0.1, trend: 5 },
    { questions: ["Is your food halal?"], answered: true, base: 0.4, trend: 1 },
    { questions: ["Get a quote for my wedding", "Quote for a corporate lunch for 60 people"], answered: true, base: 0.4, trend: 1.3, leadRate: 0.7 },
  ],
  "pixelforge-studio": [
    { questions: ["How much does a website cost?", "What is the price of an online store?"], answered: true, base: 1, trend: 1 },
    { questions: ["Can you add an AI chatbot to my website?", "Do you build AI assistants?"], answered: true, base: 0.2, trend: 5 },
    { questions: ["Do you build mobile apps for the App Store?", "Can you make an Android app?"], answered: false, base: 0.15, trend: 3 },
    { questions: ["Do you do SEO?", "Can you help with SEO for my website?"], answered: false, base: 0.4, trend: 1.2 },
    { questions: ["Do you offer maintenance?", "What does the monthly plan include?"], answered: true, base: 0.5, trend: 1 },
    { questions: ["I need a new website", "Can we book a project consultation?"], answered: true, base: 0.4, trend: 1.3, leadRate: 0.6 },
  ],
};

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hasSampleData(tenantId: string): boolean {
  return tenantId in TOPICS;
}

export function generateSampleEvents(tenantId: string, now: Date = new Date(), days = 60): ConversationEvent[] {
  const topics = TOPICS[tenantId];
  if (!topics) return [];
  // Seed per calendar day so the dashboard is stable within a day.
  const rand = mulberry32([...tenantId].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) + Math.floor(now.getTime() / 86_400_000));
  const events: ConversationEvent[] = [];
  const end = now.getTime();

  for (let d = days - 1; d >= 0; d--) {
    const progress = (days - 1 - d) / (days - 1);
    for (const topic of topics) {
      const expected = topic.base * (1 + (topic.trend - 1) * progress);
      const count = Math.floor(expected + rand());
      for (let i = 0; i < count; i++) {
        const question = topic.questions[Math.floor(rand() * topic.questions.length)];
        const ts = end - d * 86_400_000 - Math.floor(rand() * 86_000_000);
        const isLead = topic.leadRate !== undefined && rand() < topic.leadRate;
        events.push({
          v: 1,
          ts,
          tenantId,
          question,
          keywords: keywords(question),
          answered: topic.answered,
          lead: isLead ? (rand() < 0.4 ? "hot" : "warm") : undefined,
          mode: "demo",
          sample: true,
        });
      }
    }
  }
  return events.sort((a, b) => a.ts - b.ts);
}
