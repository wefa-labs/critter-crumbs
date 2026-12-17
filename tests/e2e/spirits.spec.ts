import { expect, test } from "playwright/test";
import { connectLocal } from "./session.js";

test("the addresses on the meeting floor show their individual coats before WebGL", async ({
  page,
}) => {
  test.setTimeout(90000);
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("svg.garden-spirit").first()).toBeVisible();
  expect(requests.filter((url) => url.includes("/three/"))).toEqual([]);
  await page.goto("/__preview/portraits");
  const portraits = page.locator("article .garden-spirit");
  await expect(portraits).toHaveCount(24);
  const paths = await portraits.evaluateAll((nodes) =>
    nodes.map((svg) => svg.querySelector("image")!.getAttribute("href"))
  );
  expect(new Set(paths).size).toBeGreaterThan(8);
  expect(paths.every((path) => path?.startsWith("/scenes/spirits/1/"))).toBe(true);
});

test("loss and retry keep all poses and the scatter on the Scattering floor", async ({ page }) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 375, height: 812 });
  const response = await page.request.post("/api/dev/seed", {
    data: { kind: "people", phase: "scattering" },
  });
  expect(response.ok()).toBe(true);
  const { feasts } = await response.json();
  await page.goto(`/feasts/${feasts[0].id}/scatter`);
  await connectLocal(page, 1);
  const models = page.locator(".circle-spot [data-mesh=ready]");
  await expect(models.first()).toBeVisible({ timeout: 30000 });
  const plus = page.locator('button[data-give="true"]');
  await plus.press("Enter");
  await expect(page.locator(".crumbs-left-count")).toHaveText("99");
  const canvas = page.locator("canvas.spirit-scene");
  await canvas.evaluate((node) =>
    (node as HTMLCanvasElement)
      .getContext("webgl2")!
      .getExtension("WEBGL_lose_context")!
      .loseContext()
  );
  const retry = page.getByRole("button", { name: "Try 3D again" });
  await expect(retry).toBeVisible({ timeout: 8000 });
  await expect(models).toHaveCount(0);
  await plus.press("Enter");
  await retry.click();
  await expect(models.first()).toBeVisible({ timeout: 10000 });
  await expect(page.locator(".crumbs-left-count")).toHaveText("98");
});

for (const width of [375, 1280]) {
  test(`the eight family portraits and their models agree through the feast at ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(150000);
    await page.clock.install({ time: new Date("2026-10-01T00:00:00Z") });
    await page.setViewportSize({ width, height: width === 375 ? 812 : 900 });
    await page.goto("/dev/screens?capture&critters=spirits&state=scatter&count=8&cast=family");
    const stages = page.locator(".circle-spot .stage");
    await expect(stages.locator(".garden-spirit")).toHaveCount(8);
    const paths = () =>
      stages.locator("image").evaluateAll((all) => all.map((node) => node.getAttribute("href")));
    const pictures = await paths();
    expect(new Set(pictures).size).toBe(8);
    const live = page.locator(".circle-spot [data-mesh=ready]");
    await expect(live).toHaveCount(8, { timeout: 30000 });
    const canvas = page.locator("canvas.spirit-scene");
    expect(Number(await canvas.getAttribute("data-triangles"))).toBeGreaterThan(0);
    expect(Number(await canvas.getAttribute("data-calls"))).toBeLessThanOrEqual(32);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.screenshot({ path: `.scratch/evidence/spirits-scatter-${width}.png` });
    await expect(page.locator(".crumbs-left-count")).toHaveText("12");
    await expect(page.getByRole("button", { name: "Scatter These", exact: true })).toHaveCount(0);
    const field = page.getByRole("textbox", { name: "Crumbs for Moss", exact: true });
    await field.fill("36");
    await field.press("Enter");
    await page.getByRole("button", { name: "Scatter These", exact: true }).click();
    const confirm = page
      .getByRole("dialog")
      .getByRole("button", { name: "Scatter These", exact: true });
    await expect(confirm).toBeVisible();
    // Stop the test clock before confirming so slow software rendering can't skip the wave.
    await page.clock.pauseAt(new Date("2026-10-01T00:05:00Z"));
    await confirm.press("Enter");
    await expect(page.getByRole("button", { name: "Skip to results", exact: true })).toBeVisible();
    await page.clock.runFor(48);
    await expect(live).toHaveCount(8, { timeout: 30000 });
    await page.clock.fastForward(3200);
    await page.clock.runFor(32);
    expect(await paths()).toEqual(pictures);
    await page.screenshot({ path: `.scratch/evidence/spirits-feast-${width}.png` });
    await page.clock.resume();
    await expect(page.getByRole("heading", { name: "Results", exact: true })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.locator(".results-row .garden-spirit")).toHaveCount(8);
    expect(await paths()).toEqual(pictures);
    await page.screenshot({ path: `.scratch/evidence/spirits-results-${width}.png` });
  });
}
test("Simple view and reduced motion keep ten portraits usable without downloading Three", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.addInitScript(() => localStorage.setItem("cc.view.simple", "1"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  page.on("request", (req) => requests.push(req.url()));
  await page.goto("/dev/screens?capture&critters=spirits&state=scatter&count=10");
  await expect(page.locator(".circle-spot .garden-spirit")).toHaveCount(10);
  await page.locator('button[data-give="true"]').press("Enter");
  await expect(page.locator(".crumbs-left-count")).toHaveText("11");
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(requests.filter((url) => url.includes("/three/"))).toEqual([]);
});

test("A missing paired portrait still wakes and grows in Simple view with reduced motion", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("cc.view.simple", "1"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/scenes/spirits/1/*.webp", (route) => route.abort());
  await page.goto("/__preview/portraits");
  const first = page
    .locator(".critter-grid .stage > .garden-spirit:not(.portrait-fade) .garden")
    .first();
  await expect(first).toBeVisible();
  await page.getByRole("button", { name: "Let the critters rest" }).click();
  await expect(first).toHaveAttribute("data-asleep", "true");
  await page.getByRole("button", { name: "Wake the critters" }).click();
  await expect(first).toHaveAttribute("data-asleep", "false");
  await page.getByRole("button", { name: "Show the feast pose" }).click();
  await expect
    .poll(() => first.locator(".portrait__figure").evaluate((n) => getComputedStyle(n).transform))
    .toContain("1.2275");
});
