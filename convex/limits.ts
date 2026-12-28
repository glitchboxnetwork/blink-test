import { DAY, HOUR, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError } from "convex/values";
import { components } from "./_generated/api";
import type { MutationCtx } from "./_generated/server";

const limiter = new RateLimiter(components.rateLimiter, {
  // Every picture spends Firecrawl credits, so there is one cap for everybody as well as one each.
  // The visitor id comes from the browser and can be faked; the shared cap can't be dodged.
  pictureEach: { kind: "token bucket", rate: 6, period: HOUR, capacity: 3 },
  pictureAll: { kind: "fixed window", rate: 60, period: DAY },
  lookEach: { kind: "token bucket", rate: 60, period: HOUR, capacity: 20 },
  lookPerTest: { kind: "token bucket", rate: 300, period: HOUR, capacity: 100 },
});

const MESSAGES = {
  pictureEach: "You've made a few tests in a row. Try again in a little while.",
  pictureAll: "Blink Test has taken all the pictures it can today. Try again tomorrow.",
  lookEach: "That's a lot of looking. Rest your eyes and come back in a few minutes.",
  lookPerTest: "This test is very busy right now. Try again in a few minutes.",
};

export async function spend(ctx: MutationCtx, name: keyof typeof MESSAGES, key?: string) {
  const { ok } = await limiter.limit(ctx, name, key === undefined ? {} : { key });
  if (!ok) throw new ConvexError(MESSAGES[name]);
}
