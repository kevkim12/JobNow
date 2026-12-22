// Refreshes the README pictures from the demo data: node e2e/screenshots.mjs
import { chromium } from "@playwright/test";

const base = process.env.E2E_URL ?? "http://localhost:8080";
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL });
const context = await browser.newContext({
  viewport: { width: 1280, height: 850 },
  colorScheme: "light",
});
const page = await context.newPage();
const shot = async (path, name) => {
  await page.goto(base + path);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(600);
  await page.screenshot({ path: `../docs/screenshots/${name}.png` });
};

await shot("/", "01-home");
await shot("/gigs", "02-gigs");
await shot("/jobs", "03-jobs");
await shot("/login", "04-login");
await browser.close();
