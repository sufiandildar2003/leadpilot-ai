import { describe, expect, it } from "vitest";
import { retrieve } from "@/lib/kb";
import { BM25Index, tokenize } from "@/lib/kb/bm25";
import { chunkDocs } from "@/lib/kb/chunk";
import { buildCustomTenant } from "@/lib/tenant/custom";
import { getPreset, PRESETS } from "@/lib/tenant/presets";

const aurora = getPreset("aurora-billing")!;

describe("tokenize", () => {
  it("lowercases, removes stopwords and stems plurals", () => {
    expect(tokenize("What are the Claims denials?")).toEqual(["claim", "denial"]);
  });
});

describe("chunkDocs", () => {
  it("splits documents on ## headings and titles each chunk", () => {
    const chunks = chunkDocs([
      { id: "doc", title: "Doc", body: "## First\nAlpha text.\n\n## Second\nBeta text." },
      { id: "flat", title: "Flat", body: "No headings here." },
    ]);
    expect(chunks.map((c) => c.title)).toEqual(["Doc › First", "Doc › Second", "Flat"]);
    expect(chunks[1].text).toBe("Beta text.");
  });

  it("groups paragraphs of pasted text without headings into ~700 char parts", () => {
    const para = "Lorem ipsum dolor sit amet. ".repeat(12).trim();
    const chunks = chunkDocs([{ id: "p", title: "Pasted", body: [para, para, para, para].join("\n\n") }]);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0].title).toBe("Pasted (part 1)");
    expect(chunks.every((c) => c.text.length <= 700)).toBe(true);
  });
});

describe("BM25 retrieval per business", () => {
  it("ranks the pricing section first for a pricing question", () => {
    expect(retrieve(aurora, "How much does it cost? Is there a setup fee?")[0].docId).toBe("pricing");
  });

  it("finds the HIPAA section for compliance questions", () => {
    expect(retrieve(aurora, "Will you sign a BAA for HIPAA?")[0].docId).toBe("security");
  });

  it("keeps businesses separate", () => {
    const dental = getPreset("brightsmile-dental")!;
    expect(retrieve(dental, "teeth whitening price")[0].docId).toMatch(/prices|treatments/);
    expect(retrieve(dental, "HIPAA BAA billing audit")).toHaveLength(0);
  });

  it("answers from a custom business pasted by the owner", () => {
    const cafe = buildCustomTenant({
      name: "Chai Junction",
      industry: "Café",
      leadGoal: "book a table",
      knowledge: "## Opening hours\nOpen every day from 8am to 1am.\n\n## Events\nBirthday packages start at Rs 1,500 per person.",
    });
    expect(retrieve(cafe, "what time do you open")[0].title).toContain("Opening hours");
    expect(retrieve(cafe, "birthday party package")[0].title).toContain("Events");
  });

  it("returns nothing for unrelated questions", () => {
    expect(retrieve(aurora, "best pizza recipe in naples")).toHaveLength(0);
  });

  it("only returns chunks that match, up to k", () => {
    const index = new BM25Index(
      chunkDocs([
        { id: "a", title: "A", body: "Claims billing and billing audits." },
        { id: "b", title: "B", body: "Office hours and holidays." },
        { id: "c", title: "C", body: "Credentialing with payers." },
      ]),
    );
    expect(index.search("billing", 5).map((r) => r.docId)).toEqual(["a"]);
    expect(index.search("billing hours credentialing", 2)).toHaveLength(2);
  });

  it("every demo business answers its own suggested questions", () => {
    for (const tenant of PRESETS) {
      const answered = tenant.suggestions.filter((q) => retrieve(tenant, q).length > 0);
      expect(answered.length).toBeGreaterThan(1);
    }
  });
});
