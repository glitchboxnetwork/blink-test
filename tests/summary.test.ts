import { expect, test } from "vitest";
import { shorten } from "../convex/summary";

test("keeps one or two whole sentences", () => {
  const first = "Nabarun is a graphic and AI visual designer who creates applications and bold visuals for various industries, including esports, food, hospitality, and automotive.";
  expect(shorten(`${first} He showcases his portfolio on his website and is open to connections.`)).toBe(first);
  expect(shorten("A bakery in Leeds.  It delivers by bicycle. Pause any time.")).toBe(
    "A bakery in Leeds. It delivers by bicycle.",
  );
});

test("cuts a very long sentence between words, and copes with nothing", () => {
  const cut = shorten("word ".repeat(100));
  expect(cut.length).toBeLessThanOrEqual(281);
  expect(cut.endsWith("word…")).toBe(true);
  expect(shorten("  ")).toBe("");
});
