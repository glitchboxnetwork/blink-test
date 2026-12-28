/** Counts what people remembered. "Red Logo", "the red logo" and "red logo." are the same thing. */
export function countWords(answers: { remembered: string[] }[]) {
  const counts = new Map<string, number>();
  for (const { remembered } of answers) {
    const own = new Set(
      remembered
        .map((thing) =>
          thing
            .toLowerCase()
            .replace(/[.,!?"]+/g, "")
            .replace(/^(a|an|the)\s+/, "")
            .trim(),
        )
        .filter((thing) => thing !== ""),
    );
    for (const thing of own) counts.set(thing, (counts.get(thing) ?? 0) + 1);
  }
  return [...counts]
    .map(([thing, count]) => ({ thing, count }))
    .sort((a, b) => b.count - a.count || a.thing.localeCompare(b.thing))
    .slice(0, 24);
}
