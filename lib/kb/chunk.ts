import type { KnowledgeDoc } from "../tenant/types";

export type Chunk = {
  /** Stable id, e.g. "pricing#2" */
  id: string;
  docId: string;
  /** Human-readable title shown as a source, e.g. "Pricing › Free audit" */
  title: string;
  text: string;
};

const MAX_CHUNK_CHARS = 700;

/**
 * Splits documents into topic-sized chunks:
 *  - on "## " headings when the author used them;
 *  - otherwise on blank lines, grouping paragraphs up to ~700 characters,
 *    so pasted website text or FAQs still retrieve well.
 */
export function chunkDocs(docs: KnowledgeDoc[]): Chunk[] {
  const chunks: Chunk[] = [];
  for (const doc of docs) {
    if (/^##\s+/m.test(doc.body)) {
      const sections = doc.body
        .split(/^##\s+/m)
        .map((s) => s.trim())
        .filter(Boolean);
      sections.forEach((section, i) => {
        const newline = section.indexOf("\n");
        const heading = newline === -1 ? section : section.slice(0, newline).trim();
        const text = newline === -1 ? "" : section.slice(newline + 1).trim();
        if (!text) return;
        chunks.push({ id: `${doc.id}#${i + 1}`, docId: doc.id, title: `${doc.title} › ${heading}`, text });
      });
      continue;
    }

    const groups = groupParagraphs(doc.body);
    groups.forEach((text, i) => {
      chunks.push({
        id: `${doc.id}#${i + 1}`,
        docId: doc.id,
        title: groups.length > 1 ? `${doc.title} (part ${i + 1})` : doc.title,
        text,
      });
    });
  }
  return chunks;
}

function groupParagraphs(body: string): string[] {
  const paragraphs = body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const groups: string[] = [];
  let current = "";
  for (const p of paragraphs) {
    if (current && current.length + p.length + 1 > MAX_CHUNK_CHARS) {
      groups.push(current);
      current = p;
    } else {
      current = current ? `${current}\n${p}` : p;
    }
  }
  if (current) groups.push(current);
  return groups;
}
