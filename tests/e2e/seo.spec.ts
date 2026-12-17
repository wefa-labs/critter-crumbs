import { expect, test } from "playwright/test";

const site = "https://crittercrumbs.app";
const pages = [
  ["/", "Critter Crumbs", "Split a group budget"],
  ["/how-it-works", "How it works", "Everyone gets the same crumbs"],
  ["/how-it-works/why", "Why nobody can peek", "After the feast the key exists"],
] as const;

test.use({ javaScriptEnabled: false });

test("the three public pages have readable HTML and their own share metadata", async ({
  page,
  request,
}) => {
  const descriptions = new Set<string>();
  for (const [path, heading, text] of pages) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    await expect(page.getByRole("main")).toContainText(text);
    await expect(page.locator('head meta[name="robots"]')).toHaveCount(0);
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute("href", site + path);
    await expect(page.locator('head meta[property="og:url"]')).toHaveAttribute(
      "content",
      site + path
    );
    await expect(page.locator('head meta[property="og:title"]')).toHaveAttribute(
      "content",
      await page.title()
    );
    await expect(page.locator('head meta[property="og:image"]')).toHaveAttribute(
      "content",
      `${site}/scenes/social-preview.jpg`
    );
    await expect(page.locator('head meta[property="og:image:alt"]')).toHaveAttribute(
      "content",
      /critters/
    );
    for (const [otherPath, otherHeading] of pages.filter(([otherPath]) => otherPath !== path)) {
      await expect(page.getByRole("link", { name: otherHeading })).toHaveAttribute(
        "href",
        otherPath
      );
    }
    descriptions.add(
      (await page.locator('head meta[name="description"]').getAttribute("content")) ?? ""
    );
  }
  expect(descriptions.size).toBe(pages.length);
  expect(descriptions.has("")).toBe(false);
  const robots = await request.get("/robots.txt");
  expect(robots.ok()).toBe(true);
  expect((await robots.text()).split("\n")).toContain(`Sitemap: ${site}/sitemap.xml`);
  const image = await request.get("/scenes/social-preview.jpg");
  expect(image.ok()).toBe(true);
  expect(image.headers()["content-type"]).toContain("image/jpeg");
});

test("burrow and feast links have generic previews and opt out of indexing", async ({ page }) => {
  for (const path of [
    "/burrows/example",
    "/burrows/example/critters",
    "/feasts/example",
    "/feasts/example/read",
  ]) {
    await page.goto(path);
    await expect(page.locator('head meta[name="robots"]')).toHaveAttribute("content", "noindex");
    await expect(page.locator('head meta[property="og:title"]')).toHaveAttribute(
      "content",
      "Critter Crumbs"
    );
    await expect(page.locator('head meta[property="og:url"]')).toHaveCount(0);
    await expect(page.locator('head link[rel="canonical"]')).toHaveCount(0);
    await expect(page.locator("#root")).toBeEmpty();
  }
});
