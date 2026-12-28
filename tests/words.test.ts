import { expect, test } from "vitest";
import { countWords } from "../src/words";

test("the same thing in different spellings counts once per person", () => {
  expect(
    countWords([
      { remembered: ["The red logo", "red logo."] },
      { remembered: ["Red Logo", "bread"] },
    ]),
  ).toEqual([
    { thing: "red logo", count: 2 },
    { thing: "bread", count: 1 },
  ]);
});
