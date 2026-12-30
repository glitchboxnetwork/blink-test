// Records the demo video against a running copy of Blink Test.
//   npm install --no-save playwright-core
//   node scripts/record-demo.mjs https://your-app.convex.site your-website.com demo.mp4
// Needs Google Chrome and ffmpeg. Set CHROME or FFMPEG if they aren't in the usual place.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

const [app, website, output = "demo.mp4"] = process.argv.slice(2);
if (!app || !website) throw new Error("Usage: node scripts/record-demo.mjs <app address> <website> [output]");

const frames = mkdtempSync(join(tmpdir(), "blink-demo-"));
mkdirSync(frames, { recursive: true });
const font = readFileSync(
  new URL("../node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2", import.meta.url),
).toString("base64");

const browser = await chromium.launch(
  process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" },
);
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const stage = await context.newPage();
await stage.setContent(`<!doctype html><style>
  @font-face { font-family: A; src: url(data:font/woff2;base64,${font}); font-weight: 100 900; font-stretch: 62% 125%; }
  body { margin: 0; height: 1080px; overflow: hidden; background: #111; color: #fff; font-family: A; }
  iframe { position: absolute; top: 40px; height: 880px; border: 0; background: #fff; transition: left .7s, width .7s; }
  #owner { left: 60px; width: 1800px; } #visitor { left: 1960px; width: 880px; }
  .split #owner { width: 880px; } .split #visitor { left: 980px; }
  #caption { position: absolute; inset: 920px 60px 0; display: grid; place-content: center; text-align: center; font-size: 46px; font-weight: 700; line-height: 1.15; }
  #end { position: absolute; inset: 0; background: #fff; color: #111; display: grid; place-content: center; text-align: center; gap: 24px; opacity: 0; transition: opacity .5s; pointer-events: none; font-size: 38px; }
  #end b { font-size: 150px; font-weight: 800; font-stretch: 125%; line-height: 1; } .over #end { opacity: 1; }
</style><iframe id="owner" name="owner"></iframe><iframe id="visitor" name="visitor"></iframe>
<div id="caption"></div><div id="end"><b>Blink Test</b><span>Made with Convex and Firecrawl for Build Break</span><span>${new URL(app).host}</span></div>`);

const wait = (ms) => stage.waitForTimeout(ms);
const caption = (text) => stage.evaluate((t) => void (document.getElementById("caption").textContent = t), text);
const load = (name, url) =>
  stage.evaluate(([n, u]) => void (document.getElementById(n).src = u), [name, url]);
const type = async (field, text) => {
  await field.click();
  await field.pressSequentially(text, { delay: 65 });
};

await load("owner", app);
const owner = stage.frameLocator("#owner");
const visitor = stage.frameLocator("#visitor");
await owner.locator(".chart").waitFor();
await wait(1000);

const shots = [];
const cdp = await context.newCDPSession(stage);
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
  const file = join(frames, `${String(shots.length).padStart(6, "0")}.jpg`);
  writeFileSync(file, Buffer.from(data, "base64"));
  shots.push({ file, at: metadata.timestamp });
  void cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: 1920, maxHeight: 1080 });

await caption("People decide what a website is in about five seconds.");
await wait(4000);
await caption("Paste an address. Firecrawl takes the picture and reads what it says. (Wait shortened.)");
await type(owner.locator("#address"), website);
await wait(700);
await owner.getByRole("button", { name: "Make a test" }).click();
const asked = Date.now() / 1000;
await owner.locator(".share").waitFor({ timeout: 90000 });
const ready = Date.now() / 1000;
await wait(1500);
await caption("You get a link to send to people who have never seen the site.");
await wait(3500);

const link = await owner.locator(".share code").innerText();
await stage.evaluate(() => document.body.classList.add("split"));
await load("visitor", link);
await caption("Left: the owner's page. Right: someone opening the link.");
const open = visitor.getByRole("button", { name: "Open my eyes" });
await open.waitFor();
await wait(3000);
await open.click();
await caption("They get five seconds. The owner sees that someone is looking.");
await visitor.locator(".blurred").waitFor({ timeout: 15000 });
await caption("Then it's gone. Where did your eyes go first?");
await wait(2000);
const picture = await visitor.locator(".blurred").boundingBox();
await visitor.locator(".blurred").click({ position: { x: picture.width * 0.3, y: picture.height * 0.4 } });
await caption("What was it for? What do you remember?");
await type(visitor.locator(".questions label input"), "A designer's portfolio");
await type(visitor.getByLabel("Thing 1"), "big letters");
await type(visitor.getByLabel("Thing 2"), "a name");
await wait(600);
await visitor.getByRole("button", { name: "Show me the answer" }).click();
await visitor.locator(".verdicts").waitFor();
await caption("Only now do they see what the site says it is, and mark their own guess.");
await wait(5000);
await visitor.locator(".verdicts .yes").click();
await caption("The answer lands on the owner's page live, through Convex.");
await wait(3000);

await stage.evaluate(() => document.body.classList.remove("split"));
await caption("More people look, and the page keeps up. (Demo answers, typed by us.)");
const others = [
  { purpose: "Someone who makes apps", things: ["big letters", "colours"], x: 0.6, y: 0.5, verdict: "partly" },
  { purpose: "A design studio", things: ["a name", "a photo"], x: 0.35, y: 0.3, verdict: "yes" },
];
await Promise.all(
  others.map(async (person) => {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
    await page.goto(link);
    await page.getByRole("button", { name: "Open my eyes" }).click();
    await page.locator(".blurred").waitFor({ timeout: 15000 });
    const box = await page.locator(".blurred").boundingBox();
    await page.locator(".blurred").click({ position: { x: box.width * person.x, y: box.height * person.y } });
    await page.locator(".questions label input").fill(person.purpose);
    await page.getByLabel("Thing 1").fill(person.things[0]);
    await page.getByLabel("Thing 2").fill(person.things[1]);
    await page.getByRole("button", { name: "Show me the answer" }).click();
    await page.locator(`.verdicts .${person.verdict}`).click();
  }),
);
await wait(3500);
await caption("Where they looked, what stuck, and whether they understood it.");
await owner.locator(".seen").evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "start" }));
await wait(5500);
await owner.locator(".guesses").evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "end" }));
await wait(3500);
await stage.evaluate(() => document.body.classList.add("over"));
await wait(4000);
await cdp.send("Page.stopScreencast");
const end = Date.now() / 1000;
await browser.close();

// Chrome only sends a picture when something changes, so each one is held until the next.
// The wait for Firecrawl is squeezed into two seconds.
const squeeze = Math.min(1, 2 / (ready - asked));
const onScreen = (from, to) => {
  const waiting = Math.max(0, Math.min(to, ready) - Math.max(from, asked));
  return Math.max(0.001, to - from - waiting * (1 - squeeze)).toFixed(4);
};
const list = shots
  .map((shot, i) => `file '${shot.file.replaceAll("\\", "/")}'\nduration ${onScreen(shot.at, shots[i + 1]?.at ?? end)}`)
  .join("\n");
writeFileSync(join(frames, "list.txt"), `${list}\nfile '${shots.at(-1).file.replaceAll("\\", "/")}'\n`);
execFileSync(
  process.env.FFMPEG ?? "ffmpeg",
  ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(frames, "list.txt"),
    "-vf", "fps=30,scale=1920:1080,format=yuv420p", "-c:v", "libx264", "-crf", "20", "-preset", "medium",
    "-movflags", "+faststart", output],
  { stdio: "inherit" },
);
console.log(`${output}: ${shots.length} pictures`);
