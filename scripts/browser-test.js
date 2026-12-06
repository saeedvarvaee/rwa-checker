import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const host = "127.0.0.1";
const port = 4173;
const baseUrl = `http://${host}:${port}`;
const server = spawn("python3", ["-m", "http.server", String(port), "--bind", host], {
  stdio: "ignore",
  windowsHide: true
});
let browser;

async function waitForServer() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return;
    } catch {
      // The local server may need another moment to bind its port.
    }
    await delay(250);
  }
  throw new Error("The local HTTP server did not become ready.");
}

try {
  await waitForServer();
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") pageErrors.push(message.text());
  });
  page.on("dialog", (dialog) => dialog.accept());

  const response = await page.goto(baseUrl, { waitUntil: "networkidle" });
  if (!response?.ok()) throw new Error(`Application returned HTTP ${response?.status()}.`);

  await page.locator(".question").first().waitFor({ state: "visible" });
  const profiles = ["real-estate", "private-credit", "bonds", "commodities"];
  const counts = {};

  for (const profile of profiles) {
    await page.locator("#asset-type").selectOption(profile);
    await page.locator(".question").first().waitFor({ state: "visible" });
    const count = await page.locator(".question").count();
    if (count < 1) throw new Error(`No questions rendered for profile ${profile}.`);
    counts[profile] = count;
  }

  await page.locator("#asset-type").selectOption("real-estate");
  await page.locator("#asset-name").fill("Playwright E2E Sample Asset");
  const yesAnswers = page.locator('input[type="radio"][value="yes"]');
  const answerCount = await yesAnswers.count();
  if (answerCount < 1) throw new Error("No affirmative answer controls were rendered.");
  for (let index = 0; index < answerCount; index += 1) {
    await yesAnswers.nth(index).check();
  }

  await page.locator("#evaluate-button").click();
  await page.locator("#results").waitFor({ state: "visible" });
  const score = (await page.locator("#overall-score").textContent())?.trim();
  if (score !== "100") throw new Error(`Expected an all-Yes score of 100, received ${score}.`);
  await page.locator("#export-button").waitFor({ state: "visible" });
  if (await page.locator("#export-button").isDisabled()) {
    throw new Error("JSON export did not become available after report generation.");
  }

  await page.setViewportSize({ width: 360, height: 800 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  if (overflow) throw new Error("The application has horizontal overflow at a 360px viewport.");

  if (pageErrors.length) {
    throw new Error(`Browser console/runtime errors detected:\n${pageErrors.join("\n")}`);
  }

  console.log("PASS browser E2E: application boot and assessment JSON loading");
  console.log(`PASS browser E2E: all asset profiles rendered (${JSON.stringify(counts)})`);
  console.log(`PASS browser E2E: all-Yes real-estate assessment generated score ${score}/100`);
  console.log("PASS browser E2E: report export control enabled");
  console.log("PASS browser E2E: responsive viewport check at 360px");
  console.log("PASS browser E2E: no browser console or uncaught runtime errors");
} catch (error) {
  console.error("FAIL browser E2E:", error);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  server.kill("SIGTERM");
}
