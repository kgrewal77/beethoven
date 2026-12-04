// Accessibility check: serves the built site (dist/), walks every page in
// dark and light mode at desktop and phone sizes, in each language, and runs
// axe on each.
// The preview server sends the production security headers, so anything the
// Content-Security-Policy blocks on our pages fails the scan too.
// Exits 1 if axe finds anything. Run `npm run build` first.
//   npm run a11y
import { readFileSync, readdirSync } from "node:fs";
import { AxeBuilder } from "@axe-core/playwright";
import { chromium } from "playwright";
import { preview } from "vite";
import { readScriptHashes, securityHeaders } from "../server/securityHeaders.ts";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const VIEWPORTS = {
  desktop: { width: 1280, height: 800 },
  phone: { width: 390, height: 844 },
};
// Each language is served at /<lang>; English (the default) at /.
const LANGUAGES = readdirSync("src/content");
const copyFor = (lang, namespace) =>
  JSON.parse(readFileSync(`src/content/${lang}/${namespace}.json`, "utf8"));
const PAGE_COUNT = 12; // intro, nine symphonies, concerts, programme
const SETTLE_MS = 900; // page flip animation plus the music settle delay

// Static files only: the concerts API isn't needed to render the pages.
const headers = Object.entries(securityHeaders(readScriptHashes("dist")));
const server = await preview({
  configFile: false,
  logLevel: "warn",
  preview: { port: 0, strictPort: false },
  plugins: [
    {
      name: "security-headers",
      configurePreviewServer: (s) => {
        s.middlewares.use((_req, res, next) => {
          for (const [name, value] of headers) res.setHeader(name, value);
          next();
        });
      },
    },
  ],
});
const url = server.resolvedUrls.local[0];

const found = new Map();
const errors = [];

const scan = async (page, where) => {
  // The embedded YouTube player is YouTube's markup, out of our hands.
  const result = await new AxeBuilder({ page })
    .withTags(TAGS)
    .exclude('iframe[src*="youtube"]')
    .analyze();
  for (const v of result.violations) {
    for (const node of v.nodes) {
      const key = `${v.id} ${node.target.join(" ")}`;
      if (!found.has(key)) {
        found.set(key, { where, impact: v.impact, rule: v.id, help: v.help, target: node.target.join(" ") });
      }
    }
  }
};

const browser = await chromium.launch();
try {
  for (const lang of LANGUAGES) for (const [size, viewport] of Object.entries(VIEWPORTS)) {
    const name = `${lang} ${size}`;
    const common = { ...copyFor("en", "common"), ...copyFor(lang, "common") };
    const stream = { ...copyFor("en", "stream"), ...copyFor(lang, "stream") };
    const context = await browser.newContext({ viewport, reducedMotion: "reduce", locale: "en-US" });
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
    // Our own pages' policy violations (not those inside YouTube's frame).
    await page.addInitScript(() => {
      if (window.top !== window) return;
      document.addEventListener("securitypolicyviolation", (e) => {
        const where = e.sourceFile ? ` at ${e.sourceFile}:${e.lineNumber}` : "";
        const sample = e.sample ? ` "${e.sample}"` : "";
        console.error(`CSP blocked ${e.blockedURI || "inline"} (${e.effectiveDirective})${where}${sample} on ${location.pathname}`);
      });
    });
    page.on("console", (m) => {
      if (m.type() === "error" && m.text().startsWith("CSP blocked")) {
        errors.push(`${name}: ${m.text()}`);
      }
    });
    await page.goto(new URL(lang === "en" ? "/" : `/${lang}`, url).href, { waitUntil: "load" });
    await page.waitForTimeout(SETTLE_MS);

    await scan(page, `${name} intro with music prompt`);
    const no = page.getByRole("button", { name: common.player.no, exact: true });
    if (await no.count()) await no.click();

    for (let i = 1; i < PAGE_COUNT; i++) {
      await page.keyboard.press("PageDown");
      await page.waitForTimeout(SETTLE_MS);
      await scan(page, `${name} page ${i}`);
    }

    await page.getByRole("button", { name: common.modeToggle.toLightLabel }).click();
    await page.waitForTimeout(1500);
    await scan(page, `${name} light`);
    const about = page.getByRole("button", { name: stream.aboutMe });
    if (await about.isVisible()) {
      await about.click();
      await page.waitForTimeout(500);
      await scan(page, `${name} light about`);
    }
    await context.close();
  }
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}

for (const v of found.values()) {
  console.error(`[${v.impact}] ${v.rule}: ${v.help}\n    ${v.target}\n    (${v.where})`);
}
for (const e of errors) console.error(`Page error: ${e}`);
console.log(`axe: ${found.size} violation(s), ${errors.length} page error(s)`);
process.exit(found.size || errors.length ? 1 : 0);
