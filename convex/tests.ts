import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { spend } from "./limits";
import { device } from "./schema";
import { readAddress } from "./url";

const MAX_LOOKS = 500;
const SLUG_LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";

export async function findTest(ctx: QueryCtx | MutationCtx, slug: string) {
  return await ctx.db
    .query("tests")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
}

/** Starts a test. Firecrawl takes the picture in the background and the page updates by itself. */
export const create = mutation({
  args: { address: v.string(), device, visitor: v.string(), ownerKey: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const address = readAddress(args.address);
    if ("error" in address) throw new ConvexError(address.error);
    if (!/^[a-f0-9]{32}$/.test(args.ownerKey)) throw new ConvexError("Reload the page and try again.");
    await spend(ctx, "pictureEach", args.visitor.slice(0, 64));
    await spend(ctx, "pictureAll");

    let slug: string;
    do {
      slug = Array.from(
        { length: 8 },
        () => SLUG_LETTERS[Math.floor(Math.random() * SLUG_LETTERS.length)],
      ).join("");
    } while ((await findTest(ctx, slug)) !== null);

    const testId = await ctx.db.insert("tests", {
      slug,
      ownerKey: args.ownerKey,
      url: address.url,
      host: address.host,
      device: args.device,
      status: "taking",
      listed: false,
    });
    await ctx.scheduler.runAfter(0, internal.capture.takePicture, {
      testId,
      url: address.url,
      device: args.device,
    });
    return slug;
  },
});

export const savePicture = internalMutation({
  args: {
    testId: v.id("tests"),
    imageId: v.id("_storage"),
    title: v.optional(v.string()),
    summary: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, { testId, ...picture }) => {
    await ctx.db.patch(testId, { ...picture, status: "ready" });
    return null;
  },
});

export const saveFailure = internalMutation({
  args: { testId: v.id("tests"), error: v.string() },
  returns: v.null(),
  handler: async (ctx, { testId, error }) => {
    await ctx.db.patch(testId, { status: "failed", error });
    return null;
  },
});

/** Puts a test on the home page for strangers, or takes it off. Run it from the Convex dashboard. */
export const setListed = internalMutation({
  args: { slug: v.string(), listed: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { slug, listed }) => {
    const test = await findTest(ctx, slug);
    if (test === null) throw new Error("No test with that slug.");
    await ctx.db.patch(test._id, { listed });
    return null;
  },
});

/** What someone may see before they answer. It leaves out the site's name so nobody gets a hint. */
export const forVisitor = query({
  args: { slug: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      status: v.union(v.literal("taking"), v.literal("ready"), v.literal("failed")),
      device,
      image: v.union(v.string(), v.null()),
    }),
  ),
  handler: async (ctx, { slug }) => {
    const test = await findTest(ctx, slug);
    if (test === null) return null;
    return { status: test.status, device: test.device, image: await imageUrl(ctx, test) };
  },
});

/** A listed test this visitor hasn't looked at yet. */
export const nextForStranger = query({
  args: { visitor: v.string() },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, { visitor }) => {
    const listed = await ctx.db
      .query("tests")
      .withIndex("by_listed_and_status", (q) => q.eq("listed", true).eq("status", "ready"))
      .take(50);
    for (const test of listed) {
      const seen = await ctx.db
        .query("looks")
        .withIndex("by_test_and_visitor", (q) => q.eq("testId", test._id).eq("visitor", visitor))
        .first();
      if (seen === null) return test.slug;
    }
    return null;
  },
});

/** Everything the owner sees. It updates live as people answer. */
export const results = query({
  args: { slug: v.string(), ownerKey: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      url: v.string(),
      host: v.string(),
      device,
      status: v.union(v.literal("taking"), v.literal("ready"), v.literal("failed")),
      error: v.union(v.string(), v.null()),
      image: v.union(v.string(), v.null()),
      summary: v.union(v.string(), v.null()),
      lookingNow: v.number(),
      answers: v.array(
        v.object({
          id: v.id("looks"),
          purpose: v.string(),
          remembered: v.array(v.string()),
          tap: v.union(v.object({ x: v.number(), y: v.number() }), v.null()),
          verdict: v.union(v.literal("yes"), v.literal("partly"), v.literal("no"), v.null()),
        }),
      ),
    }),
  ),
  handler: async (ctx, { slug, ownerKey }) => {
    const test = await findTest(ctx, slug);
    if (test === null || test.ownerKey !== ownerKey) return null;
    const looking = await ctx.db
      .query("looks")
      .withIndex("by_test_and_status", (q) => q.eq("testId", test._id).eq("status", "looking"))
      .take(100);
    const answered = await ctx.db
      .query("looks")
      .withIndex("by_test_and_status", (q) => q.eq("testId", test._id).eq("status", "answered"))
      .order("desc")
      .take(MAX_LOOKS);
    return {
      url: test.url,
      host: test.host,
      device: test.device,
      status: test.status,
      error: test.error ?? null,
      image: await imageUrl(ctx, test),
      summary: test.summary ?? null,
      lookingNow: looking.length,
      answers: answered.map((look) => ({
        id: look._id,
        purpose: look.purpose ?? "",
        remembered: look.remembered ?? [],
        tap: look.tap ?? null,
        verdict: look.verdict ?? null,
      })),
    };
  },
});

async function imageUrl(ctx: QueryCtx, test: Doc<"tests">) {
  return test.imageId === undefined ? null : await ctx.storage.getUrl(test.imageId);
}
