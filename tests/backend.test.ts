import { register as registerRateLimiter } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import schema from "../convex/schema";
import { readAddress } from "../convex/url";

const scrape = vi.hoisted(() => vi.fn());
vi.mock("firecrawl", () => ({
  Firecrawl: class {
    scrape = scrape;
  },
}));

const modules = import.meta.glob("../convex/**/*.{ts,js}");
const OWNER = "a".repeat(32);
const ANA = "b".repeat(32);
const BEN = "c".repeat(32);

function setup() {
  const t = convexTest(schema, modules);
  registerRateLimiter(t);
  return t;
}

async function readyTest(t: ReturnType<typeof setup>) {
  const slug = await t.mutation(api.tests.create, {
    address: "bakery.example.com",
    device: "desktop",
    visitor: OWNER,
    ownerKey: OWNER,
  });
  vi.runAllTimers();
  await t.finishInProgressScheduledFunctions();
  return slug;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("FIRECRAWL_API_KEY", "fc-test");
  scrape.mockResolvedValue({
    screenshot: "https://pictures.example.com/1.jpg",
    summary: "A bakery that delivers bread.",
    metadata: { statusCode: 200, title: "Bakery" },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(new Blob(["jpeg"], { type: "image/jpeg" }))),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  scrape.mockReset();
});

test("a picture is taken and results arrive for the owner only", async () => {
  const t = setup();
  const slug = await readyTest(t);
  const before = await t.query(api.tests.forVisitor, { slug });
  expect(before).toMatchObject({ status: "ready", device: "desktop" });
  expect(JSON.stringify(before)).not.toContain("bakery");

  const lookId = (await t.mutation(api.looks.start, { slug, visitor: ANA }))!;
  expect((await t.query(api.tests.results, { slug, ownerKey: OWNER }))?.lookingNow).toBe(1);

  const truth = await t.mutation(api.looks.answer, {
    lookId,
    visitor: ANA,
    purpose: "  Sells   bread ",
    remembered: ["Loaf", " ", "Blue button", "extra"],
    tap: { x: 1.4, y: 0.5 },
  });
  expect(truth).toMatchObject({ host: "bakery.example.com", summary: "A bakery that delivers bread." });
  await t.mutation(api.looks.mark, { lookId, visitor: ANA, verdict: "yes" });

  const results = await t.query(api.tests.results, { slug, ownerKey: OWNER });
  expect(results?.lookingNow).toBe(0);
  expect(results?.answers).toMatchObject([
    { purpose: "Sells bread", remembered: ["Loaf", "Blue button"], tap: { x: 1, y: 0.5 }, verdict: "yes" },
  ]);
  expect(await t.query(api.tests.results, { slug, ownerKey: BEN })).toBeNull();
});

test("each person gets one look, and nobody can answer for someone else", async () => {
  const t = setup();
  const slug = await readyTest(t);
  const lookId = (await t.mutation(api.looks.start, { slug, visitor: ANA }))!;
  expect(await t.mutation(api.looks.start, { slug, visitor: ANA })).toBeNull();
  await expect(
    t.mutation(api.looks.answer, { lookId, visitor: BEN, purpose: "x", remembered: [] }),
  ).rejects.toThrow("lost your place");
  await expect(
    t.mutation(api.looks.mark, { lookId, visitor: ANA, verdict: "yes" }),
  ).rejects.toThrow("lost your place");
});

test("someone who leaves halfway stops counting as looking", async () => {
  const t = setup();
  const slug = await readyTest(t);
  await t.mutation(api.looks.start, { slug, visitor: ANA });
  vi.advanceTimersByTime(5 * 60 * 1000 + 1);
  await t.finishInProgressScheduledFunctions();
  expect(await t.query(api.tests.results, { slug, ownerKey: OWNER })).toMatchObject({
    lookingNow: 0,
    answers: [],
  });
});

test.each([
  ["Firecrawl fails", () => scrape.mockRejectedValue(new Error("timeout"))],
  ["the site is a 404", () => scrape.mockResolvedValue({ screenshot: "x", metadata: { statusCode: 404 } })],
  ["the key is missing", () => vi.stubEnv("FIRECRAWL_API_KEY", "")],
])("the owner is told when %s", async (_name, breakIt) => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  breakIt();
  const t = setup();
  const slug = await readyTest(t);
  const results = await t.query(api.tests.results, { slug, ownerKey: OWNER });
  expect(results?.status).toBe("failed");
  expect(results?.error).toBeTruthy();
});

test("strangers are only offered listed tests they haven't seen", async () => {
  const t = setup();
  const slug = await readyTest(t);
  expect(await t.query(api.tests.nextForStranger, { visitor: ANA })).toBeNull();
  await t.mutation(internal.tests.setListed, { slug, listed: true });
  expect(await t.query(api.tests.nextForStranger, { visitor: ANA })).toBe(slug);
  await t.mutation(api.looks.start, { slug, visitor: ANA });
  expect(await t.query(api.tests.nextForStranger, { visitor: ANA })).toBeNull();
});

test("one person can't use up the pictures", async () => {
  const t = setup();
  for (let i = 0; i < 3; i++) await readyTest(t);
  await expect(readyTest(t)).rejects.toThrow("few tests in a row");
});

test.each(["", "nonsense", "http://localhost:3000", "http://192.168.1.1", "http://[::1]/", "ftp://example.com", "https://me:pw@example.com", "printer.local"])(
  "refuses %j as an address",
  (typed) => expect(readAddress(typed)).toHaveProperty("error"),
);
test("accepts ordinary addresses", () => {
  expect(readAddress(" www.Example.com/shop#top ")).toEqual({
    url: "https://www.example.com/shop",
    host: "example.com",
  });
});
