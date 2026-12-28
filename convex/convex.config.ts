import { defineApp } from "convex/server";
import { v } from "convex/values";
import rateLimiter from "@convex-dev/rate-limiter/convex.config.js";
import staticHosting from "@convex-dev/static-hosting/convex.config.js";

const app = defineApp({
  httpPrefix: "/api",
  env: {
    // Optional so the first push works before the key is set. Pictures fail with a clear message until it is.
    FIRECRAWL_API_KEY: v.optional(v.string()),
  },
});
app.use(rateLimiter);
app.use(staticHosting, { httpPrefix: "/" });

export default app;
