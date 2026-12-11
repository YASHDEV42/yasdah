// Source (private repo): frontend/scripts/render-brand-assets.mjs
// What: renders app icons and per-locale social preview images with Playwright.
// Why it's interesting: a real browser shapes Arabic correctly and the script fails on missing fonts or overflow.

// Renders the Yasdah PNG assets from the committed SVGs with
// Playwright's Chromium, which shapes Arabic correctly (next/og does not).
// From frontend/, after `UPDATE_BRAND_ASSETS=1 npx vitest run tests/brand-assets.test.ts`:
//   node scripts/render-brand-assets.mjs
// Loads Manrope and IBM Plex Sans Arabic from Google Fonts; nothing else leaves the machine.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const read = (file) => fs.readFileSync(file, "utf8");
const svgBody = (file) => read(file).replace(/^<svg /, '<svg class="art" ');

const TAGLINES = {
  ar: "انشر مرّة… وخلّي صداك بكل المنصات",
  en: "Post once. Resonate everywhere.",
  tr: "Bir kez paylaş. Her yerde yankılan.",
};

const FONTS =
  "https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;800&family=IBM+Plex+Sans+Arabic:wght@500;700&display=block";

// Link preview, 1200×630: echoes radiate from the mark's centre as amber
// chevrons with the mark's slope (0.7), stroke 10→2 and opacity .22→.044.
const OG = { width: 1200, height: 630 };
const MARK_HEIGHT = 140;
const CENTER = { x: OG.width / 2, y: 167 + MARK_HEIGHT / 2 };

function echoes() {
  return [150, 230, 310, 390, 470]
    .map((reach, index) => {
      const apex = CENTER.y - reach;
      const spread = OG.width / 2 + 80;
      const points = [
        [CENTER.x - spread, apex + spread * 0.7],
        [CENTER.x, apex],
        [CENTER.x + spread, apex + spread * 0.7],
      ]
        .map(([x, y]) => `${x},${Number(y.toFixed(2))}`)
        .join(" ");
      const stroke = 10 - index * 2;
      const opacity = Number((0.22 - index * 0.044).toFixed(3));
      return `<polyline points="${points}" fill="none" stroke="#e3a23f" stroke-width="${stroke}" stroke-opacity="${opacity}" stroke-linejoin="miter"/>`;
    })
    .join("");
}

function ogHtml(locale) {
  const arabic = locale === "ar";
  const tagline = TAGLINES[locale];
  return `<!doctype html><html lang="${locale}" dir="${arabic ? "rtl" : "ltr"}"><head>
<link rel="stylesheet" href="${FONTS}">
<style>
  html,body{margin:0;width:${OG.width}px;height:${OG.height}px;background:#0f1f1b;overflow:hidden}
  .echoes{position:absolute;inset:0}
  .stack{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;padding-top:167px;box-sizing:border-box}
  .art{height:${MARK_HEIGHT}px;width:auto}
  .wordmark{display:flex;align-items:center;min-height:56px;margin-top:34px;color:#f6f3ea}
  .latin{font:800 56px/1 Manrope;letter-spacing:-0.03em}
  .arabic{font:700 47.6px/1 "IBM Plex Sans Arabic"}
  .tagline{margin-top:30px;color:rgba(246,243,234,.72);font:500 30px/1.3 ${arabic ? '"IBM Plex Sans Arabic"' : "Manrope"}}
</style></head><body>
<svg class="echoes" viewBox="0 0 ${OG.width} ${OG.height}" xmlns="http://www.w3.org/2000/svg">${echoes()}</svg>
<div class="stack">
  ${svgBody("public/brand/yasdah-logo.svg")}
  <div class="wordmark ${arabic ? "arabic" : "latin"}">${arabic ? "يصدح" : "Yasdah"}</div>
  <div class="tagline">${tagline}</div>
</div></body></html>`;
}

function iconHtml(file, size) {
  return `<!doctype html><html><head><style>
  html,body{margin:0;width:${size}px;height:${size}px;background:transparent}
  .art{display:block;width:${size}px;height:${size}px}
</style></head><body>${svgBody(file)}</body></html>`;
}

const browser = await chromium.launch();
try {
  const shots = [
    ["app/apple-icon.png", iconHtml("public/brand/yasdah-app-icon-full-bleed.svg", 180), 180, 180],
    ["public/brand/yasdah-icon-192.png", iconHtml("public/brand/yasdah-app-icon.svg", 192), 192, 192],
    ["public/brand/yasdah-icon-512.png", iconHtml("public/brand/yasdah-app-icon.svg", 512), 512, 512],
    ...Object.keys(TAGLINES).map((locale) => [
      `public/brand/og/yasdah-og-${locale}.png`,
      ogHtml(locale),
      OG.width,
      OG.height,
    ]),
  ];
  for (const [output, html, width, height] of shots) {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setContent(html, { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      await document.fonts.ready;
      if (document.documentElement.scrollWidth > window.innerWidth) {
        throw new Error("Brand asset has horizontal overflow");
      }
      const wordmark = document.querySelector(".wordmark");
      if (wordmark) {
        const { fontFamily, fontWeight } = getComputedStyle(wordmark);
        const family = fontFamily.replaceAll('"', "");
        const fontLoaded = [...document.fonts].some(
          (font) =>
            font.family.replaceAll('"', "") === family &&
            font.weight === fontWeight &&
            font.status === "loaded",
        );
        if (!fontLoaded) {
          throw new Error(`Wordmark font did not load: ${fontFamily} ${fontWeight}`);
        }
      }
    });
    if (errors.length) throw new Error(errors.join("\n"));
    fs.mkdirSync(path.dirname(output), { recursive: true });
    await page.screenshot({ path: output, omitBackground: true });
    await page.close();
    console.log(output);
  }
} finally {
  await browser.close();
}
