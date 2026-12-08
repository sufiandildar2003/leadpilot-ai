import type { AreaId } from "../scoring";

export type Level = "low" | "medium" | "high";
export type Phase = 30 | 60 | 90;

export type LibraryAction = {
  key: string;
  area: AreaId;
  phase: Phase;
  title: string;
  why: string;
  effort: Level;
  cost: Level;
  steps: string[];
  template?: string;
  /** Which leak this action helps close, matched by leak title. */
  leak?: "conversion" | "repeat";
};

/**
 * Proven, generic actions that fit almost any small business. Used for the
 * rule-based plan and as examples for the AI. {business} is replaced at runtime.
 */
export const ACTION_LIBRARY: LibraryAction[] = [
  {
    key: "fast-reply",
    area: "sales",
    phase: 30,
    title: "Reply to every enquiry within 1 hour",
    why: "Most buyers go with whoever answers first, so slow replies lose sales you already paid to attract.",
    effort: "low",
    cost: "low",
    leak: "conversion",
    steps: [
      "Install WhatsApp Business (free) and set a greeting and an away message that says when you will reply.",
      "Save 5 quick replies for your most common questions: prices, delivery, timings, payment, location.",
      "Pick two fixed times a day to clear every unread message, and turn on notifications for new chats.",
    ],
    template:
      "Hi! Thanks for contacting {business}. Here are our prices: [link or list]. Delivery takes [time]. What would you like to order, and for which day?",
  },
  {
    key: "quote-follow-up",
    area: "sales",
    phase: 30,
    title: "Follow up on every quote that gets no reply",
    why: "Many people who go quiet after a price were just busy. One polite follow-up wins back a share of them.",
    effort: "low",
    cost: "low",
    leak: "conversion",
    steps: [
      "Label every chat that got a price but no order (WhatsApp labels or a sheet).",
      "After 24 hours, send the follow-up message below.",
      "After 3 more days, send one last message with a small reason to decide now (slot filling up, free add-on).",
    ],
    template:
      "Hi [name], just checking if you had any questions about the [product] price I shared. I can still fit your order for [date]. Shall I book it for you?",
  },
  {
    key: "lead-sheet",
    area: "sales",
    phase: 60,
    title: "Track every enquiry in one simple sheet",
    why: "You can't improve what you don't count. A sheet shows where enquiries come from and where they drop out.",
    effort: "medium",
    cost: "low",
    steps: [
      "Create a Google Sheet with: date, name, where they found you, what they asked, price given, ordered (yes/no), reason if no.",
      "Fill it every day for 30 days (2 minutes at your reply times).",
      "At month end, count orders per source and the most common 'reason if no'.",
    ],
  },
  {
    key: "thank-you-review",
    area: "retention",
    phase: 30,
    title: "Send a thank-you and review request after every order",
    why: "A personal message after delivery makes customers feel remembered, and reviews bring new buyers for free.",
    effort: "low",
    cost: "low",
    leak: "repeat",
    steps: [
      "Save the message below as a quick reply.",
      "Send it the day after every delivery.",
      "Add your Google Maps or Instagram review link to it.",
    ],
    template:
      "Hi [name], thank you for ordering from {business}! We hope you loved it. If you have a minute, a quick review would really help us: [link]. See you again soon!",
  },
  {
    key: "come-back-reason",
    area: "retention",
    phase: 60,
    title: "Give customers a reason to come back",
    why: "Selling to an existing customer is far cheaper than finding a new one.",
    effort: "medium",
    cost: "low",
    leak: "repeat",
    steps: [
      "Choose one simple offer: 5th order discount, a free add-on on the next order, or a birthday treat.",
      "Keep a list of customers with their last order date.",
      "Message customers who haven't ordered in 30–45 days with the offer.",
    ],
    template: "Hi [name], it's been a while! As one of our regular customers, here's [offer] on your next order this week. Reply to book.",
  },
  {
    key: "ask-source",
    area: "marketing",
    phase: 30,
    title: "Ask every new customer how they found you",
    why: "Without this you can't tell which marketing brings sales and which only brings likes.",
    effort: "low",
    cost: "low",
    steps: [
      "Add 'How did you hear about us?' to your greeting or order form.",
      "Record the answer in your enquiry sheet.",
      "Check the totals every Friday.",
    ],
  },
  {
    key: "move-budget",
    area: "marketing",
    phase: 90,
    title: "Move your marketing money to the channel that brings sales",
    why: "Spending evenly everywhere wastes money. Doubling down on what works grows sales at the same cost.",
    effort: "medium",
    cost: "medium",
    steps: [
      "Use 60 days of 'how did you find us' data to rank channels by orders, not by likes or views.",
      "Cut spend on the weakest channel by half and add it to the best one.",
      "Compare orders from the next 30 days with the previous 30.",
    ],
  },
  {
    key: "one-line-promise",
    area: "offer",
    phase: 30,
    title: "Write your one-line promise",
    why: "When customers can't see why you're different, they compare on price alone.",
    effort: "low",
    cost: "low",
    steps: [
      "Finish the sentence in the template below in under 20 words.",
      "Put it in your bio, your greeting message and on every quote.",
      "Ask 3 customers if it describes why they chose you, and adjust.",
    ],
    template: "{business} helps [who] get [result] with [what makes you different], without [common frustration].",
  },
  {
    key: "bundle",
    area: "offer",
    phase: 60,
    title: "Create a best-seller bundle",
    why: "Bundles raise the average order value and make choosing easier.",
    effort: "medium",
    cost: "low",
    steps: [
      "Pick your best seller and 1–2 items people often buy with it.",
      "Price the bundle slightly below the separate total.",
      "Feature it first in your price list and replies for 30 days, then compare the average order.",
    ],
  },
  {
    key: "checklist",
    area: "operations",
    phase: 60,
    title: "Turn your workflow into a checklist",
    why: "Written steps stop mistakes and let someone else help, so you're not the bottleneck for everything.",
    effort: "medium",
    cost: "low",
    steps: [
      "Write each step from enquiry to follow-up as a short checklist.",
      "Move order tracking from memory or paper into one shared sheet or app.",
      "Hand one step (for example order confirmations) to a helper using the checklist.",
    ],
  },
  {
    key: "automate",
    area: "operations",
    phase: 90,
    title: "Automate the messages you send again and again",
    why: "Order confirmations, reminders and follow-ups take hours a week and are easy to automate.",
    effort: "medium",
    cost: "medium",
    steps: [
      "List the messages you send for every order.",
      "Automate the top two with an order form plus an automation tool (for example Google Forms, n8n or Zapier).",
      "Check weekly that every message went out.",
    ],
  },
  {
    key: "cost-list",
    area: "finances",
    phase: 30,
    title: "List all your costs by category",
    why: "Knowing exactly where money goes is the first step to keeping more of it.",
    effort: "low",
    cost: "low",
    steps: [
      "Go through last month's payments and group them: materials, delivery, rent, staff, ads, other.",
      "Mark costs you could cut or renegotiate.",
      "Repeat on the 1st of every month.",
    ],
  },
  {
    key: "product-profit",
    area: "finances",
    phase: 60,
    title: "Find out which products really make money",
    why: "Some best sellers can lose money after delivery and discounts. Fixing prices on them adds profit straight away.",
    effort: "medium",
    cost: "low",
    steps: [
      "For your top 5 products, write price minus materials, packaging, delivery and payment fees.",
      "Raise prices or cut costs on any product with a thin margin.",
      "Push the highest-margin products in your marketing.",
    ],
  },
];
