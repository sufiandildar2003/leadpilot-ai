/** Removes personal data before anything is stored for analytics. */
export function redactPII(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/(?:\+?\d[\d\s().-]{7,}\d)/g, "[phone]")
    .replace(/\b(?:\d[ -]*?){13,19}\b/g, "[number]")
    .replace(
      /\b(?:[Mm]y name is|I am|I'm|[Tt]his is)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/g,
      (match, name: string) => match.slice(0, match.length - name.length) + "[name]",
    );
}

const STOPWORDS = new Set(
  (
    "a an and are as at be but by can could do does for from get got has have how i if in into is it its just " +
    "me my need not of on or our please so than that the their them then there these they this to too us want " +
    "was we what when where which who why will with would you your yes no hi hello thanks thank there's what's " +
    "i'd i'm you're about any also more much many some like know tell give make help " +
    // generic business words that say nothing about the topic
    "support offer offering provide available work accept take use handle visit service option " +
    "information info question someone anyone possible able way thing kind type still really good best " +
    "during add build include first per current fully call clear own set via within next last every each " +
    "other another same such well many few lot one two ever"
  ).split(" "),
);

const NOT_PLURAL = new Set([
  "status", "campus", "bonus", "census", "virus", "focus", "plus", "nexus", "genius", "radius", "cactus",
  "chorus", "corpus", "news", "series", "species", "always", "perhaps", "whereas", "various", "previous",
]);

/** Light singular folding: "menus" -> "menu", "apps" -> "app"; leaves "anxious", "address", "analysis" alone. */
function singular(w: string): string {
  if (w.length <= 3 || !w.endsWith("s") || NOT_PLURAL.has(w) || /(ss|ous|is)$/.test(w)) return w;
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  return w.slice(0, -1);
}

/** Short words that are still meaningful topics. */
const SHORT_KEEP = new Set(["ai", "ui", "ux", "hr", "pr", "3d"]);

/**
 * Human-readable keywords for trend analysis (no aggressive stemming, so
 * dashboards show real words). Folds simple plurals: "menus" -> "menu".
 */
export function keywords(text: string, max = 12): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^['-]+|['-]+$/g, ""))
    .map(singular)
    .filter((w) => (w.length >= 3 || SHORT_KEEP.has(w)) && !STOPWORDS.has(w) && !/^\d+$/.test(w));
  return [...new Set(words)].slice(0, max);
}
