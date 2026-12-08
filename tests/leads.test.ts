import { describe, expect, it } from "vitest";
import { formatLeadEmail, signPayload } from "@/lib/leads/dispatch";
import { leadSchema } from "@/lib/leads/schema";
import { scoreLead } from "@/lib/leads/score";

const NOW = new Date("2026-12-08T10:00:00Z");
const BIZ = { id: "brightsmile-dental", name: "BrightSmile Dental Studio" };

describe("scoreLead", () => {
  it("scores an urgent lead with full details as hot", () => {
    const lead = scoreLead(
      {
        name: "Sara Khan",
        email: "sara@brightpeds.com",
        phone: "+92 300 1234567",
        need: "Need a quote this week for 8 providers",
        timeline: "asap",
      },
      BIZ,
      NOW,
    );
    expect(lead.tier).toBe("hot");
    expect(lead.score).toBe(80);
    expect(lead.business).toEqual(BIZ);
    expect(lead.reasons).toContain("+15 uses a company email domain");
    expect(lead.createdAt).toBe("2026-12-08T10:00:00.000Z");
  });

  it("scores a casual enquiry from a free email as cold", () => {
    const lead = scoreLead({ name: "Ali", email: "ali@gmail.com", need: "Just looking around" }, BIZ, NOW);
    expect(lead.tier).toBe("cold");
    expect(lead.score).toBe(0);
  });

  it("scores a mid-intent lead as warm", () => {
    const lead = scoreLead(
      { name: "Dr Lee", email: "lee@leeclinic.org", need: "Interested in your services", timeline: "1-3 months" },
      BIZ,
      NOW,
    );
    expect(lead.tier).toBe("warm");
  });
});

describe("leadSchema", () => {
  it("normalises email and trims fields", () => {
    const parsed = leadSchema.parse({
      name: "  Sara Khan ",
      email: "SARA@BrightPeds.com",
      company: "Bright Peds",
      need: "Free consultation",
    });
    expect(parsed.email).toBe("sara@brightpeds.com");
    expect(parsed.name).toBe("Sara Khan");
  });

  it("rejects invalid model output", () => {
    expect(leadSchema.safeParse({ name: "S", email: "not-an-email", need: "hi" }).success).toBe(false);
  });

  it("rejects unknown timeline values", () => {
    const result = leadSchema.safeParse({ name: "Sara", email: "s@x.com", need: "Need help", timeline: "next year" });
    expect(result.success).toBe(false);
  });
});

describe("dispatch helpers", () => {
  it("signs payloads with HMAC-SHA256", () => {
    expect(signPayload('{"a":1}', "secret")).toMatch(/^[a-f0-9]{64}$/);
    expect(signPayload('{"a":1}', "secret")).toBe(signPayload('{"a":1}', "secret"));
    expect(signPayload('{"a":1}', "secret")).not.toBe(signPayload('{"a":2}', "secret"));
  });

  it("formats a readable alert email that names the business", () => {
    const lead = scoreLead({ name: "Sara Khan", email: "sara@brightpeds.com", need: "Book a check-up" }, BIZ, NOW);
    const text = formatLeadEmail(lead);
    expect(text).toContain("BrightSmile Dental Studio");
    expect(text).toContain("Name: Sara Khan");
    expect(text).toContain("Why this score:");
  });
});
