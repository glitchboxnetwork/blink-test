const COMFORTABLE = 220;
const LONGEST = 280;

/**
 * Firecrawl's summary can run to a long paragraph. Visitors compare it with a few words of their
 * own, so keep the first sentence, and the second if the two stay short together.
 */
export function shorten(text: string): string {
  const sentences = Array.from(
    new Intl.Segmenter("en", { granularity: "sentence" }).segment(text.replace(/\s+/g, " ").trim()),
    ({ segment }) => segment.trim(),
  );
  const [first = "", second] = sentences;
  if (first.length > LONGEST) return `${first.slice(0, LONGEST).replace(/\s+\S*$/, "")}…`;
  if (second === undefined) return first;
  const both = `${first} ${second}`;
  return both.length <= COMFORTABLE ? both : first;
}
