import { test, expect } from "playwright/test";
import { connectLocal } from "./session.js";
import { watchGameScreen } from "./watch.js";

for (const width of [375, 1280]) {
  test(
    "a saved scatter stays confirmed with the statement open at " + width + "px",
    async ({ page }, testInfo) => {
      test.setTimeout(90000);
      const phone = width === 375;
      await page.setViewportSize({ width, height: phone ? 812 : 900 });
      const seed = await page.request.post("/api/dev/seed", {
        data: { kind: "people", phase: "scattering" },
      });
      expect(seed.ok()).toBe(true);
      const { feasts } = await seed.json(),
        feast = feasts[0];
      // Connect on the read route itself: a reload would drop the in-memory signer (tests/e2e/reconnect.spec.ts).
      await page.goto(`/feasts/${feast.id}/read`);
      await connectLocal(page, 1);
      const statement = page.locator(phone ? ".phone-statement" : ".panel-statement");
      await expect(statement).toBeVisible();
      const field = page.locator(".focus-count input");
      const next = page.locator(".dock-turn").last();
      if (!(await field.count())) await next.click();
      const submit = page.getByRole("button", { name: "Scatter These", exact: true });
      async function give(amount: string) {
        await field.fill(amount);
        await field.press("Enter");
      }
      async function save() {
        await submit.click();
        const accepted = page.waitForResponse(
          (r) => r.url().endsWith("/ballots") && r.request().method() === "POST"
        );
        await page
          .getByRole("dialog")
          .getByRole("button", { name: "Scatter These", exact: true })
          .click();
        expect((await accepted).status()).toBe(200);
        await expect(page.locator(".dock-scattered")).toBeFocused();
        await expect(submit).toHaveCount(0);
        await expect(statement).toBeVisible();
        await expect(page.locator(".game-toast")).toHaveText("Your scatter is in.");
      }
      await give("100");
      await save();
      await page.screenshot({ path: testInfo.outputPath("saved-" + width + "-light.png") });
      await give("75");
      await expect(page.locator(".crumbs-left-count")).toHaveText("25");
      await next.click();
      if (!(await field.count())) await next.click();
      await give("25");
      await save();
    }
  );
}

/* Start reading on the reveal opens the first statement (flow pages 34 and 35), and Back returns to the reveal. Each
   screen stays on the page until the next is ready to draw. The feast's page was once built afresh for each of its
   addresses, which left nothing but the loader on the page for a third of a second, and longer on a slow connection. */
test("Start reading takes the reveal to the first statement with nothing between, and Back returns the same way", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const seed = await page.request.post("/api/dev/seed", {
    data: { kind: "people", phase: "scattering" },
  });
  expect(seed.ok()).toBe(true);
  const { feasts } = await seed.json(),
    feast = feasts[0];
  await page.goto(`/feasts/${feast.id}`);
  await connectLocal(page, 1);
  const start = page.getByRole("button", { name: "Start reading", exact: true });
  await expect(start).toBeEnabled();
  const screen = await watchGameScreen(page);
  await start.click();
  /* focus is in the statement's words, so the keys scroll them straight away (QA accessibility-06) */
  await expect(page.locator(".phone-statement .statement-scroll")).toBeFocused();
  expect(new URL(page.url()).pathname).toBe(`/feasts/${feast.id}/read`);
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Statements are open", exact: true })
  ).toBeVisible();
  expect(await screen.states()).toEqual(["reveal", "reading", "reveal"]);
  expect(await screen.lapses()).toEqual([]);
});
