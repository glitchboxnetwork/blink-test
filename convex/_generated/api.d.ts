/* eslint-disable */
import type { ApiFromModules, FilterApi, FunctionReference } from "convex/server";
import type * as capture from "../capture.js";
import type * as limits from "../limits.js";
import type * as looks from "../looks.js";
import type * as tests from "../tests.js";
import type * as url from "../url.js";
declare const fullApi: ApiFromModules<{ capture: typeof capture; limits: typeof limits; looks: typeof looks; tests: typeof tests; url: typeof url }>;
export declare const api: FilterApi<typeof fullApi, FunctionReference<any, "public">>;
export declare const internal: FilterApi<typeof fullApi, FunctionReference<any, "internal">>;
export declare const components: {
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  staticHosting: import("@convex-dev/static-hosting/_generated/component.js").ComponentApi<"staticHosting">;
};
