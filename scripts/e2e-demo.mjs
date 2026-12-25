// End-to-end browser test of the public demo (no backend needed).
// Prerequisites: `npm run build` and `npm run start` (default http://localhost:3000).
// Uses the locally installed Chrome/Chromium through playwright-core.
import { existsSync, mkdirSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOT_DIR || "docs/screenshots";
mkdirSync(SHOTS, { recursive: true });

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter(Boolean);
  return candidates.find((p) => existsSync(p));
}

let failures = 0;
function check(name, condition) {
  if (condition) {
    console.log(`PASS  ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL  ${name}`);
  }
}

async function shot(page, name) {
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false });
}

const executablePath = findChrome();
if (!executablePath) {
  console.error("No Chrome/Chromium found. Set CHROME_PATH.");
  process.exit(2);
}
const browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
page.setDefaultTimeout(15000);
const consoleErrors = [];
page.on("pageerror", (err) => consoleErrors.push(String(err)));

try {
  // ---------- 1. Landing ----------
  await page.goto(BASE, { waitUntil: "networkidle" });
  check("landing headline renders", await page.getByRole("heading", { level: 1 }).innerText().then((t) => t.includes("Review invoices in seconds")));
  await shot(page, "01-landing");

  // ---------- 2. Login ----------
  await page.getByRole("link", { name: /Try the public demo/i }).click();
  await page.waitForURL(/\/login/);
  check("login prefills demo email", (await page.getByLabel("Email").inputValue()) === "demo@ledgerlens.app");
  // error state: wrong password
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: /Sign in to the demo/i }).click();
  await page.getByText("Use the demo credentials shown below", { exact: false }).waitFor();
  check("wrong demo password shows an error", true);
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: /Sign in to the demo/i }).click();
  await page.waitForURL(/\/dashboard/);
  check("demo login reaches the dashboard", true);

  // ---------- 3. Dashboard ----------
  await page.getByText("Aurora Print House").first().waitFor();
  check("dashboard lists the sample invoice", await page.getByText("invoice_0000.pdf").first().isVisible());
  check("dashboard shows demo mode banner", await page.getByText(/Demo mode/i).first().isVisible());
  await shot(page, "02-dashboard");

  // ---------- 4. Upload + live job status ----------
  await page.getByRole("link", { name: "Upload", exact: true }).click();
  await page.waitForURL(/\/upload/);
  await shot(page, "03-upload-idle");
  await page.getByRole("button", { name: /Use sample invoice/i }).click();
  await page.getByText("Extraction job").waitFor();
  await page.getByText("OCR & preprocessing").first().waitFor();
  await page.waitForTimeout(1100); // catch the processing state mid-flight
  const processingVisible = await page.getByText(/worker is running the pipeline/i).isVisible().catch(() => false);
  await shot(page, "03b-upload-processing");
  check("job status shows an in-progress pipeline state", processingVisible);
  await page.waitForURL(/\/invoices\/demo-/, { timeout: 20000 });
  check("finished job opens the review page automatically", true);

  // ---------- 5. Side-by-side review ----------
  await page.getByText("Extracted fields", { exact: true }).waitFor();
  check("source document is shown on the left", await page.getByAltText(/Source document invoice_0000.pdf/i).isVisible());
  check("flagged field alert is shown", await page.getByText(/flagged for review/i).first().isVisible());
  check("tax field is flagged for review", (await page.getByText(/Low confidence — confirm the tax/i).count()) > 0);
  await shot(page, "04-review-flagged");

  // Live client-side validation: break the total, expect a new flag, then reset.
  const taxInput = page.getByLabel("Tax", { exact: true });
  await taxInput.fill("9000");
  await page.getByText("Totals do not add up").waitFor();
  check("editing tax out of balance flags the total live", await page.getByText("Totals do not add up").isVisible());
  await shot(page, "05-review-editing-validation");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  check("reset restores the extracted values", (await taxInput.inputValue()) === "8527.04");

  // Save the review with a note.
  await page.getByLabel("Reviewer note").fill("Verified tax and totals against the printed invoice.");
  await page.getByRole("button", { name: /Save corrections/i }).click();
  await page.getByText(/Corrections saved — invoice marked as reviewed/i).waitFor();
  check("saving marks the invoice as reviewed", await page.getByText("Reviewed by a human", { exact: false }).first().isVisible());
  check("audit note is kept in the form", (await page.getByLabel("Reviewer note").inputValue()).includes("Verified tax"));
  await shot(page, "06-review-saved");

  // ---------- 6. Chat with citations ----------
  await page.getByRole("link", { name: "Ask documents", exact: true }).click();
  await page.waitForURL(/\/chat/);
  await shot(page, "07-chat-empty");
  await page.getByRole("button", { name: "What is the hotel limit per night for international travel?" }).click();
  await page.getByRole("button", { name: "Show source 1" }).waitFor();
  const answerText = await page.locator(".bubble.assistant").last().innerText();
  check("streamed answer contains the correct fact", answerText.includes("180 US dollars"));
  check("answer includes a clickable [1] citation", (await page.getByRole("button", { name: "Show source 1" }).count()) > 0);
  await page.getByText("1 citation").waitFor();
  await shot(page, "08-chat-answer");

  // Click the citation -> sidebar highlights the exact source.
  await page.getByRole("button", { name: "Show source 1" }).click();
  const sourceCard = page.locator(".source-card.selected");
  await sourceCard.waitFor();
  const sourceText = await sourceCard.innerText();
  check("clicking [1] selects the correct source card", sourceText.includes("Expense and Travel Policy 2026") && sourceText.includes("p. 2"));
  check("source card is marked as cited in the answer", sourceText.includes("Cited in answer"));
  check("source snippet contains the cited passage", sourceText.includes("180 US dollars per night"));
  await shot(page, "09-chat-source");

  // Unanswerable question -> refusal, no citations.
  const composer = page.getByLabel("Ask a question");
  await composer.fill("What is the stock option vesting schedule?");
  await composer.press("Enter");
  await page.getByText("Not found in the provided documents").waitFor();
  const refusalText = await page.locator(".bubble.assistant").last().innerText();
  check("unanswerable question is refused", refusalText.includes("I don't know based on the provided documents."));
  check("refusal message has no citation links", (await page.locator(".messages .bubble.assistant").last().locator(".cite-link").count()) === 0);
  await shot(page, "10-chat-refusal");

  // ---------- 7. Sign out + route protection ----------
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/login/);
  await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
  check("protected routes redirect to login after sign-out", page.url().includes("/login"));

  check("no uncaught page errors", consoleErrors.length === 0);
  if (consoleErrors.length) console.log(consoleErrors.join("\n"));
} catch (err) {
  failures += 1;
  console.error("E2E run failed:", err);
  await shot(page, "99-e2e-failure").catch(() => {});
} finally {
  await browser.close();
}

console.log(`\n${failures === 0 ? "E2E PASSED" : `E2E FAILED (${failures})`}`);
process.exit(failures === 0 ? 0 : 1);
