import type { Tenant } from "../types";

/* FICTIONAL demo businesses. All names, prices and policies are invented. */

export const brightsmile: Tenant = {
  id: "brightsmile-dental",
  name: "BrightSmile Dental Studio",
  industry: "Dental clinic",
  tagline: "Family and cosmetic dentistry",
  assistantName: "BrightSmile Assistant",
  leadGoal: "book a dental appointment",
  greeting: "Hi! I'm BrightSmile's assistant. Ask me about treatments, prices, insurance or opening hours, or book an appointment.",
  suggestions: ["How much is teeth whitening?", "Do you take insurance?", "Are you open on Saturday?", "I want to book a check-up"],
  fictional: true,
  updatedAt: "2026-11-15",
  docs: [
    {
      id: "treatments",
      title: "Treatments",
      body: `## Check-ups and cleaning
A full check-up with cleaning and X-rays takes about 45 minutes. We recommend one every six months.

## Teeth whitening
In-chair whitening takes 90 minutes and lightens teeth by several shades. Take-home whitening kits are also available.

## Braces and aligners
We offer clear aligners and traditional braces after a free orthodontic consultation.

## Emergency care
Same-day appointments are reserved every morning for toothaches, broken teeth and swelling.`,
    },
    {
      id: "prices",
      title: "Prices",
      body: `Check-up and cleaning: $95. In-chair whitening: $350. Take-home whitening kit: $180. Clear aligners: from $2,900 with monthly payment plans. Emergency visit: $120, credited towards any treatment done the same day.`,
    },
    {
      id: "insurance",
      title: "Insurance and payment",
      body: `We accept most major dental insurance plans and file claims for you. We accept cards, bank transfer and 0% payment plans on treatments over $500.`,
    },
    {
      id: "hours",
      title: "Opening hours and location",
      body: `Open Monday to Friday 9am to 7pm and Saturday 10am to 3pm. Closed on Sundays and public holidays. Free parking is available behind the building.`,
    },
  ],
};

export const keystone: Tenant = {
  id: "keystone-realty",
  name: "Keystone Realty",
  industry: "Real estate agency",
  tagline: "Buying, selling and renting homes",
  assistantName: "Keystone Assistant",
  leadGoal: "book a property viewing or free home valuation",
  greeting: "Hi! I'm Keystone Realty's assistant. Ask me about buying, selling, renting or fees, or book a viewing.",
  suggestions: ["What are your selling fees?", "How long does it take to sell?", "Do you manage rentals?", "I want a free valuation"],
  fictional: true,
  updatedAt: "2026-11-15",
  docs: [
    {
      id: "selling",
      title: "Selling your home",
      body: `## Fees
Our selling fee is 1.5% of the final sale price with no upfront cost. Professional photos, floor plans and listing on major portals are included.

## Timeline
Most homes receive an offer within 4 to 8 weeks. We give you weekly reports on viewings and feedback.

## Free valuation
A local agent visits your home and gives a written valuation within 48 hours, free and with no obligation.`,
    },
    {
      id: "buying",
      title: "Buying a home",
      body: `We help buyers shortlist homes, arrange viewings, negotiate offers and coordinate with lawyers and mortgage brokers. Buyers pay no fee to Keystone.`,
    },
    {
      id: "rentals",
      title: "Rentals and property management",
      body: `## Letting
Tenant-find service: one month's rent. We advertise, run viewings, check references and prepare the tenancy agreement.

## Full management
Full management costs 10% of monthly rent and covers rent collection, maintenance, inspections every six months and handling tenant issues.`,
    },
  ],
};

export const saffron: Tenant = {
  id: "saffron-catering",
  name: "Saffron & Co. Catering",
  industry: "Event catering",
  tagline: "Catering for weddings, corporate events and parties",
  assistantName: "Saffron Assistant",
  leadGoal: "request a catering quote",
  greeting: "Hi! I'm Saffron & Co.'s assistant. Ask me about menus, prices or event sizes, or request a quote for your event.",
  suggestions: ["What is the price per guest?", "Do you have vegetarian menus?", "What's the minimum order?", "Get a quote for my wedding"],
  fictional: true,
  updatedAt: "2026-11-15",
  docs: [
    {
      id: "menus",
      title: "Menus",
      body: `## Wedding menus
Three-course and buffet menus with live counters such as BBQ, pasta and desserts. Free menu tasting for weddings over 150 guests.

## Corporate catering
Breakfast, working lunches and evening receptions, delivered and set up at your office.

## Dietary options
Every menu has vegetarian and vegan options. Halal, gluten-free and nut-free dishes are available on request.`,
    },
    {
      id: "pricing",
      title: "Pricing",
      body: `Corporate lunches start at $18 per guest. Buffet menus start at $32 per guest and plated three-course menus at $48 per guest. Prices include staff and standard tableware. The minimum order is 25 guests. A 30% deposit confirms the booking.`,
    },
    {
      id: "booking",
      title: "Booking and coverage",
      body: `We cater events from 25 to 1,500 guests within 80 km of the city centre. Weddings should be booked at least 8 weeks ahead, corporate orders at least 3 days ahead.`,
    },
  ],
};

export const pixelforge: Tenant = {
  id: "pixelforge-studio",
  name: "PixelForge Studio",
  industry: "Web design and development agency",
  tagline: "Websites and web apps for growing businesses",
  assistantName: "PixelForge Assistant",
  leadGoal: "book a free project consultation",
  greeting: "Hi! I'm PixelForge's assistant. Ask me about websites, timelines, pricing or support, or book a free project consultation.",
  suggestions: ["How much does a website cost?", "How long does a project take?", "Do you offer maintenance?", "I need a new website"],
  fictional: true,
  updatedAt: "2026-11-15",
  docs: [
    {
      id: "services",
      title: "Services",
      body: `## Business websites
Fast, SEO-ready websites built with Next.js, with a CMS so your team can edit content.

## E-commerce
Shopify and custom online stores with payments, inventory and shipping integrations.

## Web apps and AI features
Custom dashboards, booking systems, AI chat assistants and workflow automation.`,
    },
    {
      id: "pricing",
      title: "Pricing and timelines",
      body: `Business websites start at $1,500 and take 3 to 5 weeks. Online stores start at $3,000 and take 5 to 8 weeks. Custom web apps are quoted after a discovery call. Payment is 40% upfront, 30% at design approval and 30% at launch.`,
    },
    {
      id: "support",
      title: "Support and maintenance",
      body: `Every project includes 30 days of free support after launch. Monthly maintenance plans start at $99 and cover updates, backups, uptime monitoring and small content changes.`,
    },
  ],
};
