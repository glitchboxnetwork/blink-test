import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation } from "./_generated/server";
import { spend } from "./limits";
import { tap, verdict } from "./schema";
import { findTest } from "./tests";

const GIVE_UP_AFTER = 5 * 60 * 1000;

/** Called when the picture opens. One go per person: a second look isn't a first impression. */
export const start = mutation({
  args: { slug: v.string(), visitor: v.string() },
  returns: v.union(v.id("looks"), v.null()),
  handler: async (ctx, { slug, visitor }) => {
    if (!/^[a-f0-9]{32}$/.test(visitor)) throw new ConvexError("Reload the page and try again.");
    const test = await findTest(ctx, slug);
    if (test === null || test.status !== "ready") throw new ConvexError("This test isn't ready.");
    const earlier = await ctx.db
      .query("looks")
      .withIndex("by_test_and_visitor", (q) => q.eq("testId", test._id).eq("visitor", visitor))
      .first();
    if (earlier !== null) return null;
    await spend(ctx, "lookEach", visitor);
    await spend(ctx, "lookPerTest", test._id);
    const lookId = await ctx.db.insert("looks", { testId: test._id, visitor, status: "looking" });
    await ctx.scheduler.runAfter(GIVE_UP_AFTER, internal.looks.giveUp, { lookId });
    return lookId;
  },
});

/** Saves the answers, and only then tells the visitor what the site really is. */
export const answer = mutation({
  args: {
    lookId: v.id("looks"),
    visitor: v.string(),
    purpose: v.string(),
    remembered: v.array(v.string()),
    tap: v.optional(tap),
  },
  returns: v.object({ host: v.string(), url: v.string(), summary: v.union(v.string(), v.null()) }),
  handler: async (ctx, args) => {
    const look = await ctx.db.get(args.lookId);
    if (look === null || look.visitor !== args.visitor) throw new ConvexError("We lost your place.");
    const test = await ctx.db.get(look.testId);
    if (test === null) throw new ConvexError("This test is gone.");
    if (look.status !== "answered") {
      const inside = (n: number) => Math.min(1, Math.max(0, n));
      await ctx.db.patch(look._id, {
        status: "answered",
        purpose: tidy(args.purpose, 200),
        remembered: args.remembered
          .slice(0, 3)
          .map((thing) => tidy(thing, 40))
          .filter((thing) => thing !== ""),
        tap: args.tap && { x: inside(args.tap.x), y: inside(args.tap.y) },
      });
    }
    return { host: test.host, url: test.url, summary: test.summary ?? null };
  },
});

/** The visitor compares their guess with the truth and marks it themselves. */
export const mark = mutation({
  args: { lookId: v.id("looks"), visitor: v.string(), verdict },
  returns: v.null(),
  handler: async (ctx, args) => {
    const look = await ctx.db.get(args.lookId);
    if (look === null || look.visitor !== args.visitor || look.status !== "answered") {
      throw new ConvexError("We lost your place.");
    }
    await ctx.db.patch(look._id, { verdict: args.verdict });
    return null;
  },
});

/** Someone closed the tab halfway, so they no longer count as looking. */
export const giveUp = internalMutation({
  args: { lookId: v.id("looks") },
  returns: v.null(),
  handler: async (ctx, { lookId }) => {
    const look = await ctx.db.get(lookId);
    if (look?.status === "looking") await ctx.db.patch(lookId, { status: "left" });
    return null;
  },
});

function tidy(text: string, max: number) {
  return text.replace(/\s+/g, " ").trim().slice(0, max);
}
