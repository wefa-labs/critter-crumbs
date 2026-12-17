import { expect, test, type Page } from "playwright/test";
import { connectLocal, readJson } from "./session.js";

async function openOptions(page: Page, burrow: string, start: number) {
  const gatheringEndsAt = start + 3600000;
  const scatteringEndsAt = gatheringEndsAt + 3600000;
  const id = await page.evaluate(
    async ({ burrow, gatheringEndsAt, scatteringEndsAt }) => {
      async function post(url: string, body: unknown) {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!response.ok) throw new Error(await response.text());
        return response.json() as Promise<{ id: string }>;
      }
      const { id } = await post("/api" + burrow + "/feasts", {
        title: "Garden plans",
        kind: "options",
        crumbsPerCritter: 100,
        gatheringEndsAt,
        scatteringEndsAt,
        aggregatePublic: false,
        individualOpen: false,
        options: [
          "Watering",
          "Orchard",
          "Seeds",
          "Tools",
          "Compost",
          "Repairs",
          "Paths",
          "Flowers",
        ].map((name) => ({ name })),
      });
      await post("/api/feasts/" + id + "/open", {});
      return id;
    },
    { burrow, gatheringEndsAt, scatteringEndsAt }
  );
  return { path: "/feasts/" + id, gatheringEndsAt, scatteringEndsAt };
}

for (const width of [375, 1280]) {
  test(
    "The chosen burrow home is previewed and persists at " + width + "px",
    async ({ page, request }, testInfo) => {
      test.setTimeout(90000);
      await page.setViewportSize({ width, height: width === 375 ? 812 : 900 });
      const capture = async (name: string) => {
        await page.screenshot({
          path: testInfo.outputPath(name + "-" + width + ".jpg"),
          quality: 92,
        });
      };
      await page.goto("/");
      await connectLocal(page, 1);
      await page.goto("/burrows/new");
      const choices = page.getByRole("group", { name: "Elemental home" });
      await expect(choices.getByRole("radio")).toHaveCount(4);
      await expect(choices.getByRole("radio", { name: "Water" })).toBeChecked();
      await page.getByLabel("Burrow name").fill("Feather Hollow");
      for (const name of ["Water", "Earth", "Fire", "Air"]) {
        await choices.getByRole("radio", { name }).check();
        const preview = page.locator(`[data-home="${name.toLowerCase()}"] img`);
        await expect(preview).toBeVisible();
        await preview.evaluate((el: HTMLImageElement) => el.decode());
      }
      const sky = page.locator('[data-home="air"]');
      await capture("choose");
      await page.getByRole("button", { name: "Create burrow" }).click();
      await expect(page).toHaveURL(/\/burrows\/[0-9a-f-]+$/);
      await page.reload();
      await expect(sky).toBeVisible();
      const view = await readJson<{ home: string; serverNow: number }>(
        page,
        "/api" + new URL(page.url()).pathname
      );
      expect(view.body.home).toBe("air");
      await expect(page.getByRole("link", { name: "Burrow settings" })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Feather Hollow" })).toBeVisible();
      const clock = async (now: number) =>
        expect((await request.post("/api/dev/time", { data: { now } })).ok()).toBe(true);
      const feast = await openOptions(page, new URL(page.url()).pathname, view.body.serverNow);
      await page.goto(feast.path);
      await expect(sky).toBeVisible();
      await capture("day");
      await clock(feast.scatteringEndsAt - 360000);
      await page.context().clearCookies();
      await page.goto(feast.path + "/scatter");
      await connectLocal(page, 1);
      const night = sky.locator(".home-night");
      await expect(night).toBeVisible({ timeout: 15000 });
      await expect
        .poll(async () => Number(await night.evaluate((el) => getComputedStyle(el).opacity)), {
          timeout: 15000,
        })
        .toBeGreaterThan(0.45);
      expect(Number(await night.evaluate((el) => getComputedStyle(el).opacity))).toBeLessThan(0.65);
      await capture("twilight");
      const field = page.getByRole("textbox", { name: /Crumbs for/ });
      await field.fill("100");
      await field.press("Enter");
      const save = page.getByRole("button", { name: "Scatter These", exact: true });
      await save.click();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Scatter These", exact: true })
        .click();
      await expect(page.locator(".dock-scattered")).toBeVisible();
      await clock(feast.scatteringEndsAt - 20000);
      await page.reload();
      await expect(night).toBeVisible({ timeout: 15000 });
      await expect
        .poll(async () => Number(await night.evaluate((el) => getComputedStyle(el).opacity)), {
          timeout: 15000,
        })
        .toBeGreaterThan(0.95);
      await capture("night");
      await clock(feast.scatteringEndsAt + 1000);
      await page.clock.install({ time: new Date("2026-10-01T00:00:00Z") });
      await page.goto(feast.path);
      const glow = sky.locator(".home-feast");
      await expect(glow).toBeVisible({ timeout: 15000 });
      const replay = page.getByRole("button", { name: "Replay Feast" });
      await expect(replay).toBeVisible({ timeout: 20000 });
      await expect(glow).toHaveCSS("opacity", "1");
      await page.clock.pauseAt(new Date("2026-10-01T00:01:00Z"));
      await replay.press("Enter");
      await page.clock.runFor(64);
      await expect(page.locator('[data-game-state="feast"]')).toBeVisible();
      await expect
        .poll(async () => Number(await glow.evaluate((el) => getComputedStyle(el).opacity)))
        .toBeLessThan(0.5);
      await page.clock.fastForward(3100);
      await expect
        .poll(async () => Number(await glow.evaluate((el) => getComputedStyle(el).opacity)))
        .toBeGreaterThan(0.5);
      await expect(sky.locator(".home-motes")).toBeVisible();
      await capture("feast");
      await page.clock.resume();
      await expect(replay).toBeVisible({ timeout: 15000 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.reload();
      await expect(glow).toHaveCSS("opacity", "1", { timeout: 20000 });
      await replay.click();
      await expect(sky.locator(".home-motes")).not.toBeVisible();
      await expect(replay).toBeVisible({ timeout: 5000 });
    }
  );
}

for (const width of [375, 1280]) {
  test(
    "Burrow settings keep previews private and only let the creator save at " + width + "px",
    async ({ page, browser, request, baseURL }, testInfo) => {
      test.setTimeout(90000);
      const viewport = { width, height: width === 375 ? 812 : 900 };
      await page.setViewportSize(viewport);
      const seed = await request.post("/api/dev/seed", {
        data: { kind: "people", phase: "gathering" },
      });
      expect(seed.ok()).toBe(true);
      const { burrowId } = await seed.json();
      const path = "/burrows/" + burrowId;
      const settings = page.getByRole("link", { name: "Burrow settings" });
      const save = page.getByRole("button", { name: "Save home" });
      const stored = async () =>
        (await readJson<{ home: string | null }>(page, "/api" + path)).body.home;
      await page.goto("/");
      await connectLocal(page, 1);
      await page.goto(path);
      await expect(settings).toBeVisible();
      await settings.click();
      await expect(page.getByRole("heading", { name: "Burrow settings" })).toBeVisible();
      await expect(save).toBeDisabled();
      await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
      await page.getByRole("radio", { name: "Earth", exact: true }).check();
      const sky = page.locator('[data-home="earth"]');
      await expect(sky.locator(".home-day")).toBeVisible();
      await page.getByRole("button", { name: "Night", exact: true }).click();
      await expect(sky.locator(".home-night")).toBeVisible();
      await page.getByRole("button", { name: "Feast", exact: true }).click();
      await expect(sky.locator(".home-feast")).toBeVisible();
      await sky.locator(".home-feast img").evaluate((n: HTMLImageElement) => n.decode());
      await page.screenshot({
        path: testInfo.outputPath("preview-" + width + ".jpg"),
        quality: 93,
      });
      expect(await stored()).toBeNull();
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
      await expect(settings).toBeVisible();
      expect(await stored()).toBeNull();
      await settings.click();
      await page.getByRole("radio", { name: "Fire", exact: true }).check();
      await save.click();
      await expect(settings).toBeVisible();
      expect(await stored()).toBe("fire");
      await settings.click();
      await expect(page.getByRole("radio", { name: "Fire", exact: true })).toBeChecked();
      await expect(save).toBeDisabled();
      await page.getByRole("radio", { name: "Water", exact: true }).check();
      await save.click();
      await expect(settings).toBeVisible();
      await page.reload();
      await expect(page.locator('[data-home="water"]')).toBeVisible();
      const member = await browser.newPage({ baseURL: baseURL!, viewport });
      try {
        await member.goto("/");
        await connectLocal(member, 2);
        for (const target of [path, path + "/settings"]) {
          await member.goto(target);
          await expect(member.locator('[data-home="water"]')).toBeVisible();
          await expect(member.getByRole("link", { name: "Burrow settings" })).toHaveCount(0);
          await expect(member.getByRole("button", { name: "Save home" })).toHaveCount(0);
        }
      } finally {
        await member.close();
      }
    }
  );
}

test("An empty result keeps the lit home after the feast", async ({ page, request }) => {
  const seed = await request.post("/api/dev/seed", { data: { kind: "people", phase: "feast" } });
  expect(seed.ok()).toBe(true);
  const { burrowId, feasts } = await seed.json();
  await page.goto("/");
  await connectLocal(page, 1);
  const change = await page.evaluate(
    async (id) =>
      (
        await fetch("/api/burrows/" + id, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ home: "water" }),
        })
      ).status,
    burrowId
  );
  expect(change).toBe(200);
  await page.goto("/feasts/" + feasts[0].id);
  await expect(page.locator('[data-game-state="nobody"]')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('[data-home="water"] .home-feast')).toHaveCSS("opacity", "1");
});
