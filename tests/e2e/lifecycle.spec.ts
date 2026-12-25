import { test, expect, type BrowserContext, type Page } from "playwright/test";
import { readFile } from "node:fs/promises";
import {
  canonicalJSON,
  type Address,
  type CloseRecord,
  type Feast,
  type Phase,
  type PublishedEntry,
  type Statement,
} from "@critter-crumbs/shared";
import { keccak256, stringToHex } from "viem";
import { connectQaAccount, installQaAccount } from "./qa-account.js";
import { connectLocal, readJson } from "./session.js";
import { watchGameScreen, watchNextLoad } from "./watch.js";

type ExpectedTotal = [crumbs: number, share: [number, number], csvShare: string];
type StatementView = { phase: Phase; statements: Statement[] };
type Scenario = {
  initial: string[];
  replacement: string;
  totals: Record<string, ExpectedTotal>;
};
const scenarios: Record<Feast["kind"], Scenario> = {
  people: {
    initial: ["Fern", "Moss", "Fern", "Pebble", "Clover", "Hazel"],
    replacement: "Pebble",
    totals: {
      Moss: [100, [1, 6], "0.166667"],
      Fern: [160, [4, 15], "0.266667"],
      Pebble: [140, [7, 30], "0.233333"],
      Clover: [100, [1, 6], "0.166667"],
      Hazel: [100, [1, 6], "0.166667"],
      Willow: [0, [0, 1], "0.000000"],
      Acorn: [0, [0, 1], "0.000000"],
      Juniper: [0, [0, 1], "0.000000"],
    },
  },
  options: {
    initial: ["Community garden", "Community garden", "Shared library"],
    replacement: "Repair workshop",
    totals: {
      "Community garden": [160, [8, 15], "0.533333"],
      "Shared library": [100, [1, 3], "0.333333"],
      "Repair workshop": [40, [2, 15], "0.133333"],
    },
  },
};

/**
 * The one account whose page draws in 3D in the default view: the first, on a phone, open from gathering to the results.
 * CI has no GPU, so Chromium draws WebGL on the CPU: a slow runner painted a 1280 px stage about once a second, and two
 * such pages took 150 s of this test's 240. spirits.spec.ts covers the 3D stage at 1280.
 */
const MESH_INDEX = 1;

async function focusCritter(page: Page, names: string[], name: string) {
  const focus = page.locator(".focus-row .focus-name");
  // Desktop shows the focused name on the floor and hides the phone's dock label.
  const spot = page.locator('.circle-spot[data-slot="0"]');
  await expect(spot).toBeVisible();
  const current = Number(await spot.getAttribute("data-spot"));
  const target = names.indexOf(name);
  expect(current).toBeGreaterThanOrEqual(0);
  expect(target).toBeGreaterThanOrEqual(0);
  const forward = (target - current + names.length) % names.length;
  const next = forward <= names.length / 2;
  const button = page.getByRole("button", { name: next ? "Next" : "Previous", exact: true });
  for (let step = 0; step < (next ? forward : names.length - forward); step++) await button.click();
  await expect(spot).toHaveAttribute("data-spot", String(target));
  await expect(focus).toHaveText(name);
}

async function setCrumbs(page: Page, names: string[], name: string, crumbs: number) {
  await focusCritter(page, names, name);
  const field = page.getByRole("textbox", { name: `Crumbs for ${name}`, exact: true });
  await field.fill(String(crumbs));
  await field.press("Enter");
}

async function submit(page: Page) {
  await page.getByRole("button", { name: "Scatter These", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Confirm your scatter" })
    .getByRole("button", { name: "Scatter These", exact: true })
    .click();
  const scattered = page.locator(".dock-scattered");
  // The save encrypts, signs and posts between frames, so a slow runner needs longer than the default wait.
  await expect(scattered).toBeVisible({ timeout: 20_000 });
  await expect(scattered).toBeFocused();
}

async function ownReceipts(page: Page, path: string, count: number) {
  const { status, body } = await readJson<{
    ownReceipts: Omit<PublishedEntry, "attester">[];
  }>(page, path);
  expect(status).toBe(200);
  expect(body.ownReceipts).toHaveLength(count);
  return body.ownReceipts;
}

async function expectScattersHidden(page: Page, apiPath: string) {
  for (const endpoint of ["key", "ballots"]) {
    const { status, body } = await readJson(page, `${apiPath}/${endpoint}`);
    expect(status).toBe(400);
    expect(body).toMatchObject({ error: "scatter.closed" });
  }
  await expect(page.getByRole("heading", { name: "Results", exact: true })).toHaveCount(0);
}

async function downloadResults(page: Page) {
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download CSV", exact: true }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^feast-.+-results\.csv$/);
  return readFile(await download.path(), "utf8");
}

for (const kind of ["people", "options"] as const)
  for (const view of ["Simple view", "painted garden", "default view"]) {
    const simple = view === "Simple view",
      spirits = view !== "painted garden";
    const look = spirits ? "" : "?critters=garden";
    test(`${kind} lifecycle in ${view} opens independently and exports the latest scatter`, async ({
      browser,
      baseURL,
      request,
    }, testInfo) => {
      test.setTimeout(240_000);
      if (!baseURL || !/^http:\/\/127\.0\.0\.1:\d+$/.test(baseURL))
        throw new Error("Lifecycle QA requires a loopback dev stack");
      const origin = baseURL;
      const { initial, replacement, totals } = scenarios[kind];
      const seeded = await request.post("/api/dev/seed", {
        data: { kind, phase: "gathering" },
      });
      expect(seeded.ok()).toBe(true);
      const {
        feasts: [feast],
        accounts,
      } = (await seeded.json()) as {
        feasts: [Feast];
        accounts: { address: Address; name: string }[];
      };
      const feastPath = `/feasts/${feast.id}`;
      const apiPath = `/api${feastPath}`;
      const contexts: BrowserContext[] = [];
      const errors: string[] = [];
      const requests: string[] = [];
      async function newPage(context: BrowserContext) {
        const page = await context.newPage();
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("request", (value) => requests.push(value.url()));
        return page;
      }
      async function openPage(index: number) {
        const context = await browser.newContext({
          baseURL: origin,
          viewport:
            !simple && spirits && index > 2
              ? { width: 1280, height: 900 }
              : { width: 375, height: 812 },
        });
        contexts.push(context);
        await context.addInitScript(
          ({ origin, simple }) => {
            if (location.origin === origin)
              localStorage.setItem("cc.view.simple", simple ? "1" : "0");
          },
          { origin, simple: simple || (spirits && index !== MESH_INDEX) }
        );
        const page = await newPage(context);
        if (simple) await installQaAccount(page, origin, feast, index);
        return page;
      }
      try {
        const connect = (page: Page, index: number) =>
          simple ? connectQaAccount(page) : connectLocal(page, index);
        const first = await openPage(1);
        await first.goto(feastPath + look, { waitUntil: "domcontentloaded" });
        await connect(first, 1);
        const second = await openPage(2);
        await second.goto(feastPath + look, { waitUntil: "domcontentloaded" });
        await connect(second, 2);
        const contribution = "A concrete contribution for this rehearsal.";
        const text = `${contribution}\nhttps://example.com/notes`;
        const statement = first.locator(".statement-editor").first();
        const editor = statement.getByRole("textbox");
        const save = statement.getByRole("button", { name: "Save statement", exact: true });
        await expect(editor).toHaveValue(/\S/);
        await editor.fill(text);
        await expect(editor).toHaveValue(text);
        await expect(statement.getByText("Saved.", { exact: true })).toHaveCount(0);
        await save.click();
        await expect(statement.getByText("Saved.", { exact: true })).toHaveCount(1);
        await expect(editor).toHaveValue(text);
        const authorAddress = accounts[0]!.address;
        const savedStatement = expect.objectContaining({ authorAddress, body: text });
        const authorView = await readJson<StatementView>(first, apiPath);
        expect(authorView.status).toBe(200);
        expect(authorView.body.phase).toBe("gathering");
        expect(authorView.body.statements).toContainEqual(savedStatement);
        const observer = await readJson<{ address: Address }>(second, "/api/me");
        expect(observer.status).toBe(200);
        expect(observer.body.address).toBe(accounts[1]!.address);
        const hidden = await readJson<StatementView>(second, apiPath);
        expect(hidden.status).toBe(200);
        expect(hidden.body.phase).toBe("gathering");
        expect(hidden.body.statements).not.toContainEqual(
          expect.objectContaining({ authorAddress })
        );
        expect(hidden.body.statements).not.toContainEqual(
          expect.objectContaining({ body: expect.stringContaining(contribution) })
        );
        expect(
          (await request.post("/api/dev/time", { data: { now: feast.gatheringEndsAt } })).ok()
        ).toBe(true);
        const revealed = await readJson<StatementView>(second, apiPath);
        expect(revealed.status).toBe(200);
        expect(revealed.body.phase).toBe("scattering");
        expect(revealed.body.statements).toContainEqual(savedStatement);
        await second.goto(`${feastPath}/read${look}`, { waitUntil: "domcontentloaded" });
        await expect(second.locator(".phone-statement")).toBeVisible();
        for (let i = 0; i < feast.targets.findIndex((target) => target.name === "Moss"); i++)
          await second.locator(".dock-turn").last().click();
        await expect(
          second.locator(".statement-text").filter({ hasText: contribution })
        ).toBeVisible();
        expect(requests.some((url) => /(?:\/three\/|\/three[-.]|@react-three)/.test(url))).toBe(
          false
        );
        const screens: Awaited<ReturnType<typeof watchGameScreen>>[] = [];
        const received: PublishedEntry[] = [];
        const names = feast.targets.map((target) => target.name);
        const gatheringPages = [first, second];
        for (const [i, name] of initial.entries()) {
          const gatheringPage = gatheringPages[i];
          const page = gatheringPage ?? (await openPage(i + 1));
          if (gatheringPage) await page.context().clearCookies();
          await page.goto(`${feastPath}/scatter${look}`, { waitUntil: "domcontentloaded" });
          await connect(page, i + 1);
          const { status, body: profile } = await readJson<{ address: Address }>(page, "/api/me");
          expect(status).toBe(200);
          expect(profile.address).toBe(accounts[i]!.address);
          await expect(page.locator(".game-scene .portrait-v2").first()).toBeVisible();
          if (spirits)
            await expect(page.locator(".game-scene .garden-spirit")).toHaveCount(
              feast.targets.length
            );
          if (simple || !spirits || i + 1 !== MESH_INDEX)
            await expect(page.locator("canvas")).toHaveCount(0);
          else
            await expect(page.locator(".circle-spot [data-mesh=ready]").first()).toBeVisible({
              timeout: 16000,
            });
          const screen = await watchGameScreen(page);
          if (kind === "people") {
            await focusCritter(page, names, accounts[i]!.name);
            const focus = page.locator(".focus-row");
            await expect(focus).toContainText("You");
            await expect(focus.getByRole("textbox")).toHaveCount(0);
            await expect(focus.getByRole("button")).toHaveCount(0);
            await page
              .locator('.circle-spot[data-slot="0"]')
              .getByRole("button", { name: "You", exact: true })
              .press("Enter");
            await expect(page.locator(".crumbs-left-count")).toHaveText("100");
          }
          await setCrumbs(page, names, name, 100);
          await submit(page);
          const [receipt] = await ownReceipts(page, apiPath, 1);
          received.push({ ...receipt!, attester: profile.address });
          if (gatheringPage) screens.push(screen);
          else {
            await expectScattersHidden(page, apiPath);
            expect(await screen.lapses()).toEqual([]);
            await page.close();
          }
        }
        await setCrumbs(first, names, initial[0]!, 60);
        await setCrumbs(first, names, replacement, 40);
        await submit(first);
        const [, latest] = await ownReceipts(first, apiPath, 2);
        received.push({ ...latest!, attester: received[0]!.attester });
        for (const page of gatheringPages) await expectScattersHidden(page, apiPath);
        await first.screenshot({ path: testInfo.outputPath("scatter-375.png"), fullPage: true });
        for (const screen of screens) expect(await screen.lapses()).toEqual([]);
        expect(
          (await request.post("/api/dev/time", { data: { now: feast.scatteringEndsAt } })).ok()
        ).toBe(true);
        const {
          status,
          body: { closeRecord },
        } = await readJson<{ closeRecord: CloseRecord }>(first, `${apiPath}/ballots`);
        expect(status).toBe(200);
        expect(closeRecord.published).toEqual(received);
        const counted = received.slice(1);
        expect(closeRecord.counted).toEqual(counted);
        expect([...names].sort()).toEqual(Object.keys(totals).sort());
        const targetTotals = [...feast.targets]
          .sort((a, b) => a.position - b.position)
          .map((target) => {
            const [crumbs, share, csvShare] = totals[target.name]!;
            return { target, crumbs, share, csvShare };
          });
        const hash = keccak256(
          stringToHex(
            canonicalJSON({
              feastId: feast.id,
              publishedSetHash: closeRecord.publishedSetHash,
              crumbsIssued: 100,
              counted: counted.map(({ uid }) => uid),
              totals: targetTotals.map(({ target, crumbs, share }) => ({
                targetId: target.id,
                crumbs,
                share,
              })),
            })
          )
        );
        const csv = [
          "critter,address,crumbs,share",
          ...targetTotals.map(
            ({ target, crumbs, csvShare }) =>
              `${target.name},${target.ownerAddress ?? ""},${crumbs},${csvShare}`
          ),
          "",
        ].join("\r\n");
        const expectedRows = targetTotals
          .filter(({ crumbs }) => crumbs > 0)
          .sort((a, b) => b.crumbs - a.crumbs)
          .map(({ target, crumbs }) => ({ name: target.name, crumbs: String(crumbs) }));
        // Each retained context opens the result with its own session and receipt history.
        for (const [i, context] of contexts.entries()) {
          const gatheringPage = gatheringPages[i];
          const page = gatheringPage ?? (await newPage(context));
          const screen = await watchNextLoad(page);
          if (gatheringPage) await page.reload({ waitUntil: "domcontentloaded" });
          else await page.goto(`${feastPath}/scatter${look}`, { waitUntil: "domcontentloaded" });
          const { status, body: profile } = await readJson<{ address: Address }>(page, "/api/me");
          expect(status).toBe(200);
          expect(profile.address).toBe(accounts[i]!.address);
          await expect(page.locator("[data-result-hash]")).toHaveAttribute(
            "data-result-hash",
            hash,
            { timeout: 20_000 }
          );
          // The feast can end on its own at any moment, taking Skip with it, so nothing here waits for the button: if it
          // goes after taking focus, Enter lands on the Results heading, where it does nothing.
          const skipping = await page
            .getByRole("button", { name: "Skip to results", exact: true })
            .evaluateAll(([skip]) => {
              skip?.focus();
              return Boolean(skip);
            });
          if (skipping) await page.keyboard.press("Enter");
          await expect(page.getByRole("heading", { name: "Results", exact: true })).toBeFocused();
          await expect(page.locator("h1")).toHaveCount(1);
          await expect(
            page
              .locator(".results-list")
              .getByText(
                `${initial.length} of 8 scattered · ${initial.length * 100} crumbs in all`,
                { exact: true }
              )
          ).toBeVisible();
          const rows = await page.locator(".results-row").evaluateAll((rows) =>
            rows.map((row) => ({
              name: row.querySelector(".results-name")?.textContent,
              crumbs: row.querySelector(".results-amount")?.firstChild?.textContent,
            }))
          );
          expect(rows).toEqual(expectedRows);
          await page.getByText("Result fingerprint", { exact: true }).click();
          await expect(page.locator(".results-fingerprint code")).toBeVisible();
          await expect(page.locator(".results-fingerprint code")).toHaveText(hash);
          if (spirits)
            await expect(page.locator(".results-row .garden-spirit")).toHaveCount(
              expectedRows.length
            );
          expect(await downloadResults(page)).toBe(csv);
          expect(await screen.states()).toContain("results");
          expect(await screen.lapses()).toEqual([]);
          if (page !== first) await page.close();
        }
        // the page behind Why nobody can peek, from the results, comes back to them settled, without playing the feast again
        await first.getByRole("link", { name: "Why nobody can peek", exact: true }).click();
        await expect(
          first.getByRole("heading", { level: 1, name: "Why nobody can peek", exact: true })
        ).toBeFocused();
        await first.getByRole("button", { name: "Got it", exact: true }).click();
        await expect(first.getByRole("heading", { name: "Results", exact: true })).toBeFocused();
        await expect(
          first.getByRole("button", { name: "Skip to results", exact: true })
        ).toHaveCount(0);
        // who did not scatter is named as the burrow knows them, in an options feast too, where nobody is a critter (QA lifecycle-04)
        const unscattered = first.locator(".results-sum").filter({ hasText: "didn't scatter." });
        await expect(unscattered).toContainText("Juniper");
        await expect(unscattered).not.toContainText("0x");
        await first.screenshot({ path: testInfo.outputPath("results-375.png"), fullPage: true });
        expect(errors).toEqual([]);
      } finally {
        for (const context of contexts) await context.close();
      }
    });
  }
