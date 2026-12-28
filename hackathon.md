# Hackathon log

- **Project:** Blink Test
- **Event:** Build Break
- **What it does:** Shows people a website for five seconds, then tells its owner what they understood.
- **Live app:** not deployed
- **Repo:** private
- **Frontend:** Convex static hosting
- **Convex deployment:** not deployed
- **Components:** @convex-dev/rate-limiter, @convex-dev/static-hosting
- **Partner stack:** convex, firecrawl
- **Convex features:** schema, indexes, queries, mutations, actions, scheduled functions, file storage, realtime queries
- **Auth:** none
- **AI models:** none
- **Started:** 2026-12-28T09:59:30Z
- **Last updated:** 2026-12-28T09:59:30Z

## Partner evidence

- **Convex:** schema, live results, scheduled picture taking, file storage, rate limits, hosting (`convex/schema.ts`, `convex/tests.ts`, `convex/looks.ts`, `convex/limits.ts`, `convex/convex.config.ts`)
- **Firecrawl:** one scrape returns the screenshot people see and the summary their guesses are compared with (`convex/capture.ts`)

## Log

### 2026-12-28 - working tree
First version of the whole loop: paste an address, Firecrawl takes the picture in a scheduled action,
visitors get one five-second look each, answer, then see what the site says it is and mark their own
guess (`convex/capture.ts`, `convex/looks.ts`, `src/Look.tsx`). The owner's page shows answers, taps
and people looking right now through one live query (`convex/tests.ts`, `src/Results.tsx`). Rate limits
protect the Firecrawl credits (`convex/limits.ts`). Tested with a stand-in for Firecrawl; no real
scrape or deployment yet.
