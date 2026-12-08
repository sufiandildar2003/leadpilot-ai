import type { Tenant } from "../types";

/** FICTIONAL demo business. All names, prices and policies are invented. */
export const aurora: Tenant = {
  id: "aurora-billing",
  name: "Aurora Medical Billing",
  industry: "Healthcare revenue cycle management",
  tagline: "Medical billing for independent U.S. practices",
  assistantName: "Aurora Assistant",
  leadGoal: "book a free billing audit or discovery call",
  greeting:
    "Hi! I'm the assistant for Aurora Medical Billing. Ask me about services, pricing, onboarding or HIPAA, or request a free billing audit.",
  suggestions: ["How much does billing cost?", "Do you work with athenahealth?", "Are you HIPAA compliant?", "I'd like a free billing audit"],
  fictional: true,
  updatedAt: "2026-11-15",
  docs: [
  {
    id: "services",
    title: "Services",
    body: `## Medical billing and claims
We prepare and submit clean claims to Medicare, Medicaid and commercial payers within 24 hours of receiving charge data. Every claim is scrubbed against payer rules before submission.

## Denial management
Our team works every denied or rejected claim, corrects the root cause and resubmits or appeals. We report denial reasons monthly so practices can fix front-desk issues.

## Eligibility and benefits verification
We verify insurance eligibility and benefits before each scheduled visit, so patients know their responsibility up front.

## Credentialing
We enroll new providers with payers and keep CAQH profiles current. Typical credentialing takes 60 to 120 days depending on the payer.

## Patient statements and A/R follow-up
We send clear patient statements and follow up on unpaid insurance balances older than 30 days.`,
  },
  {
    id: "pricing",
    title: "Pricing",
    body: `## How pricing works
Pricing is a percentage of collections, so we only earn when the practice gets paid. Standard plans range from 4% to 7% of monthly collections depending on claim volume and specialty.

## Minimum and setup
There is no setup fee for practices that sign a 12-month agreement. Month-to-month plans carry a one-time onboarding fee of $499. The minimum monthly fee is $350.

## Free audit
New practices can request a free billing audit covering the last 90 days of claims. The audit shows denial rate, days in A/R and estimated lost revenue.`,
  },
  {
    id: "onboarding",
    title: "Onboarding process",
    body: `## Timeline
Onboarding takes about two weeks. Week one covers EHR/PM system access, payer enrollment review and fee schedule setup. Week two runs a parallel billing test before we take over.

## Supported systems
We work inside the practice's existing system. Supported EHR/PM platforms include athenahealth, eClinicalWorks, Kareo/Tebra, AdvancedMD, DrChrono and NextGen.

## What we need from the practice
Read access to the PM system, payer contracts or fee schedules, a list of active providers with NPI numbers, and a point of contact at the front desk.`,
  },
  {
    id: "specialties",
    title: "Specialties we serve",
    body: `We specialise in outpatient practices with 1 to 25 providers. Strong experience in family medicine, internal medicine, pediatrics, behavioral health, physical therapy, chiropractic, dermatology and urgent care. We do not currently bill for hospitals or skilled nursing facilities.`,
  },
  {
    id: "security",
    title: "Security and HIPAA",
    body: `## HIPAA compliance
We sign a Business Associate Agreement (BAA) with every client. Staff complete HIPAA training at hire and annually.

## Data protection
All data is accessed through encrypted connections, with multi-factor authentication on every account and role-based access so staff only see the practices they work on. We never store PHI on personal devices.

## Chat privacy
This website assistant never asks for patient health information. Please do not share patient details in the chat.`,
  },
  {
    id: "results",
    title: "Typical results",
    body: `Practices that switch to us typically see first-pass claim acceptance above 95%, days in A/R reduced to under 35 days within three months, and a measurable drop in denials once front-desk issues are fixed. Results vary by specialty and payer mix.`,
  },
  {
    id: "contact",
    title: "Contact and hours",
    body: `Our support team works Monday to Friday, 8am to 6pm U.S. Eastern Time. Existing clients get a dedicated account manager. Prospective clients can book a free 20-minute discovery call through this assistant by sharing their name, work email and what they need help with.`,
  },
],
};
