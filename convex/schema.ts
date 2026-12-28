import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const device = v.union(v.literal("desktop"), v.literal("phone"));
export const verdict = v.union(v.literal("yes"), v.literal("partly"), v.literal("no"));
export const tap = v.object({ x: v.number(), y: v.number() });

export default defineSchema({
  // One website picture that people are shown for five seconds.
  tests: defineTable({
    slug: v.string(),
    // Whoever holds this key can read the results. It never leaves the server in a query.
    ownerKey: v.string(),
    url: v.string(),
    host: v.string(),
    device,
    status: v.union(v.literal("taking"), v.literal("ready"), v.literal("failed")),
    error: v.optional(v.string()),
    imageId: v.optional(v.id("_storage")),
    title: v.optional(v.string()),
    summary: v.optional(v.string()),
    // Offered to strangers on the home page. Only set from the Convex dashboard.
    listed: v.boolean(),
  })
    .index("by_slug", ["slug"])
    .index("by_listed_and_status", ["listed", "status"]),

  // One person's five seconds.
  looks: defineTable({
    testId: v.id("tests"),
    visitor: v.string(),
    status: v.union(v.literal("looking"), v.literal("answered"), v.literal("left")),
    purpose: v.optional(v.string()),
    remembered: v.optional(v.array(v.string())),
    tap: v.optional(tap),
    verdict: v.optional(verdict),
  })
    .index("by_test_and_status", ["testId", "status"])
    .index("by_test_and_visitor", ["testId", "visitor"]),
});
