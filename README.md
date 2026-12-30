# Blink Test

Show people your website for five seconds, then find out what they understood.

Paste an address and Blink Test takes a picture of the site and gives you a link to share. Each
person sees the picture for five seconds. Then it closes, and they say where their eyes went first,
what the site was for and what they remember. Only after that do they see what the site says it is,
and they mark their own guess: yes, partly or no. You watch the answers arrive live.

**Try it:** https://moonlit-canary-987.convex.site

Made for [Build Break](https://buildbreak.sh) with Convex and Firecrawl.

## How it uses Convex

- **Live queries** drive the results page, including how many people are looking right now.
- **Scheduled functions** start the picture in the background, and stop counting someone as looking if they leave halfway.
- **A Node action** calls Firecrawl, and **file storage** keeps the picture.
- **The rate limiter component** protects the Firecrawl credits, per person and for everybody together.
- **The static hosting component** serves the site, so backend and frontend ship with one command.

## How it uses Firecrawl

One scrape gives both halves of the test: the `screenshot` people look at, and the `summary` their
guesses are compared with. See [`convex/capture.ts`](convex/capture.ts).

## What visitors can and can't see

- Before answering, the visitor's query returns only the picture. The site's name, address and summary arrive after they answer.
- Results need the owner's private key, which is kept in their browser and in the private results link.
- There are no accounts. Visitors are a random id in their own browser, so each gets one look per test.

## Run it

```sh
npm install
npx convex env set FIRECRAWL_API_KEY   # after the first `npm run dev` has made the project
npm run dev
```

`npm run check` runs the type check and the tests. `npm run deploy` puts it live on `convex.site`.

To offer a test to strangers on the home page, run `tests:setListed` from the Convex dashboard with
`{ "slug": "...", "listed": true }`.

## Credits

Tenrin entered this project and directed it. Claude (Anthropic) proposed the idea and wrote the
design, code and tests. MIT licence.
