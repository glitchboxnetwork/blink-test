"use node";

import { Firecrawl } from "firecrawl";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { device } from "./schema";
import { shorten } from "./summary";

const VIEWPORT = {
  desktop: { width: 1280, height: 800 },
  phone: { width: 390, height: 780 },
};
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

/**
 * Firecrawl opens the site once and gives us both halves of the test: the picture people see
 * for five seconds, and a plain summary to hold their guesses up against.
 */
export const takePicture = internalAction({
  args: { testId: v.id("tests"), url: v.string(), device },
  returns: v.null(),
  handler: async (ctx, { testId, url, device }) => {
    const apiKey = process.env.FIRECRAWL_API_KEY;
    if (!apiKey) {
      await ctx.runMutation(internal.tests.saveFailure, {
        testId,
        error: "Pictures aren't switched on yet: the Firecrawl key is missing.",
      });
      return null;
    }
    try {
      const page = await new Firecrawl({ apiKey }).scrape(url, {
        formats: [
          "summary",
          { type: "screenshot", fullPage: false, viewport: VIEWPORT[device], format: "jpeg", quality: 85 },
        ],
        mobile: device === "phone",
        waitFor: 1500,
        timeout: 60000,
      });
      const status = page.metadata?.statusCode;
      if (typeof status === "number" && status >= 400) throw new Error(`The site answered ${status}`);
      if (!page.screenshot) throw new Error("No screenshot came back");

      // Firecrawl's link stops working after a day, so keep our own copy.
      const picture = await fetch(page.screenshot);
      if (!picture.ok) throw new Error(`The screenshot answered ${picture.status}`);
      const blob = await picture.blob();
      if (!blob.type.startsWith("image/") || blob.size > MAX_IMAGE_BYTES) {
        throw new Error("The screenshot wasn't a usable picture");
      }
      const imageId = await ctx.storage.store(blob);
      const summary = shorten(page.summary ?? page.metadata?.description ?? "");
      await ctx.runMutation(internal.tests.savePicture, {
        testId,
        imageId,
        title: page.metadata?.title?.slice(0, 200),
        summary: summary || undefined,
      });
    } catch (error) {
      console.error("takePicture failed", url, error);
      await ctx.runMutation(internal.tests.saveFailure, {
        testId,
        error: "We couldn't open that site. Check the address, or try another page.",
      });
    }
    return null;
  },
});
