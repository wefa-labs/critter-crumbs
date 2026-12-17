import { resolve } from "node:path";
import { expect, test, type Page } from "playwright/test";
import { createServer, type ViteDevServer } from "vite";

// Exercise the configured build without changing the rehearsal accounts on the shared stack.
test.setTimeout(60000);
let server: ViteDevServer;
const network = "eip155:" + (process.env.EAS_CHAIN_ID || "84532");
test.beforeAll(async () => {
  server = await createServer({
    configFile: "packages/app/vite.config.ts",
    envFile: false,
    cacheDir: resolve("node_modules/.vite-reown-test"),
    resolve: {
      alias: { "@walletconnect/ethereum-provider": resolve("tests/e2e/reown-transport.ts") },
    },
    define: { "import.meta.env.VITE_REOWN_PROJECT_ID": JSON.stringify("0".repeat(32)) },
    server: { port: 51943, strictPort: false, hmr: false },
  });
  await server.listen();
});
test.afterAll(async () => server?.close());

let unexpected: string[];
test.beforeEach(async ({ page }) => {
  unexpected = [];
  const serverNow = Date.UTC(2026, 11, 12);
  await page.clock.setFixedTime(serverNow);
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== "127.0.0.1") {
      if (
        url.hostname !== "api.web3modal.org" ||
        !["/getWallets", "/appkit/v1/project-limits", "/getWalletImage/test"].includes(
          url.pathname
        ) ||
        url.searchParams.has("names") ||
        url.searchParams.has("rdns") ||
        url.href.includes("private-link")
      )
        unexpected.push(url.pathname);
      if (url.pathname === "/appkit/v1/project-limits")
        return route.fulfill({ json: { planLimits: { tier: "starter" } } });
      if (url.pathname === "/getWalletImage/test")
        return route.fulfill({
          contentType: "image/svg+xml",
          body: '<svg xmlns="http://www.w3.org/2000/svg"/>',
        });
      expect(url.searchParams.get("chains")).toBe(network);
      return route.fulfill({
        json: {
          data: [
            {
              id: "test",
              image_id: "test",
              name: "Phone App",
              order: 1,
              mobile_link: "sample://",
              supports_wc: true,
              chains: [network],
            },
            {
              id: "second",
              name: "Second App",
              order: 2,
              mobile_link: "second://",
              supports_wc: true,
              chains: [network],
            },
          ],
          count: 2,
        },
      });
    }
    if (url.pathname === "/api/dev/config")
      return route.fulfill({ json: { enabled: false, serverNow } });
    if (url.pathname === "/api/session/nonce")
      return route.fulfill({
        json: {
          serverNow,
          nonce: "a".repeat(32),
          issuedAt: serverNow,
          expiresAt: serverNow + 600000,
        },
      });
    if (url.pathname.startsWith("/api/"))
      return route.fulfill({ status: 401, json: { error: "err.sessionExpired", serverNow } });
    return route.continue();
  });
  await page.routeWebSocket(/.*/, (socket) => socket.close());
});
test.afterEach(async ({ page }) => {
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  expect(unexpected).toEqual([]);
});

async function announceExtension(page: Page) {
  await page.addInitScript(() => {
    window.addEventListener("eip6963:requestProvider", () => {
      window.dispatchEvent(
        new CustomEvent("eip6963:announceProvider", {
          detail: {
            info: {
              uuid: "350670db-19fa-4704-a166-e52e178b59d2",
              name: "Test Extension",
              icon: "https://example.invalid/icon.png",
              rdns: "org.example.test",
            },
            provider: {
              request: async () => {
                document.body.dataset.extensionRequest = "received";
                throw new Error("Rejected");
              },
            },
          },
        })
      );
    });
  });
}

test("Connect opens AppKit directly, returns focus and retries a rejected extension", async ({
  page,
}) => {
  await announceExtension(page);
  await page.goto(server.resolvedUrls!.local[0]! + "?private-link");
  const connect = page.getByRole("button", { name: "Connect", exact: true });
  await connect.click();
  const picker = page.getByRole("alertdialog");
  await expect(picker.getByRole("button", { name: /Test Extension/ })).toBeVisible({
    timeout: 10000,
  });
  await expect(picker).toBeFocused();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(picker).toHaveCount(0);
  await expect(connect).toBeFocused();
  await connect.click();
  await picker.getByRole("button", { name: /Test Extension/ }).click();
  await expect(page.getByText(/Connection wasn't confirmed/).first()).toBeVisible();
  await connect.click();
  await picker.getByRole("button", { name: /qr code/i }).click();
  await expect(picker.getByTestId("wui-qr-code")).toBeVisible();
  await expect(page.getByRole("alertdialog")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(connect).toBeFocused();
  await connect.click();
  await page.evaluate(() => window.dispatchEvent(new Event("approve-pairing")));
  await expect(picker).toBeFocused();
});

for (const width of [375, 1280]) {
  test.describe(`stalled Reown requests at ${width}px`, () => {
    test.use({
      viewport: { width, height: 812 },
      isMobile: width === 375,
      hasTouch: width === 375,
    });
    for (const path of ["/appkit/v1/project-limits", "/getWallets", "/getWalletImage/test"]) {
      test(`can cancel, retry and use an extension while ${path} hangs`, async ({ page }) => {
        await announceExtension(page);
        const url = "https://api.web3modal.org" + path + "**";
        let resume!: () => void;
        const held = new Promise<void>((resolve) => {
          resume = resolve;
        });
        await page.route(url, async (route) => {
          await held;
          await route.fallback();
        });
        try {
          await page.goto(server.resolvedUrls!.local[0]! + "?private-link");
          const connect = page.getByRole("button", { name: "Connect", exact: true });
          const requested = page.waitForRequest(url);
          await connect.click();
          await requested;
          const picker = page.getByRole("alertdialog");
          const extension = picker.getByRole("button", { name: /Test Extension/ });
          await expect(picker).toBeFocused();
          await expect(extension).toBeVisible();
          if (path === "/getWalletImage/test")
            await expect(picker.getByRole("button", { name: /Phone App/ })).toBeVisible();
          await page.keyboard.press("Escape");
          await expect(connect).toBeFocused();
          await connect.click();
          await extension.click();
          await expect(page.locator("body")).toHaveAttribute("data-extension-request", "received");
          await expect(connect).toBeEnabled();
        } finally {
          resume();
        }
      });
    }
  });
}

test.describe("phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  test("a saved pairing reconnects only to the chosen app", async ({ page }) => {
    await page.addInitScript(() => {
      window.open = (href) => {
        const url = new URL(String(href));
        if (url.searchParams.get("uri")?.startsWith("wc:")) {
          document.body.dataset.pairedApp = url.protocol;
          window.dispatchEvent(new Event("approve-pairing"));
        } else if (url.searchParams.has("requestId") && url.searchParams.has("sessionTopic")) {
          document.body.dataset.openedForSigning = url.protocol;
        }
        return null;
      };
    });
    await page.goto(server.resolvedUrls!.local[0]!);
    const body = page.locator("body");
    const choose = async (name: RegExp) => {
      await page.getByRole("button", { name: "Connect", exact: true }).tap();
      await page.getByRole("alertdialog").getByRole("button", { name }).tap();
    };
    await choose(/Phone App/);
    await expect(body).toHaveAttribute("data-signer", "sample:");
    await expect(body).toHaveAttribute("data-opened-for-signing", "sample:");
    await page.reload();
    const connect = page.getByRole("button", { name: "Connect", exact: true });
    await connect.tap();
    await expect(page.getByRole("alertdialog")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(connect).toBeEnabled();
    await choose(/Phone App/);
    await expect(body).toHaveAttribute("data-signer", "sample:");
    await expect(body).not.toHaveAttribute("data-paired-app");
    await expect(body).toHaveAttribute("data-opened-for-signing", "sample:");
    await page.reload();
    await choose(/Second App/);
    await expect(body).toHaveAttribute("data-signer", "second:");
    await expect(body).toHaveAttribute("data-opened-for-signing", "second:");
    await expect(body).not.toHaveAttribute("data-disconnected", "sample:");
    await page.reload();
    await choose(/Phone App/);
    await expect(body).toHaveAttribute("data-signer", "sample:");
    await expect(body).toHaveAttribute("data-opened-for-signing", "sample:");
    await expect(body).toHaveAttribute("data-paired-app", "sample:");
    await page.evaluate(() => localStorage.removeItem("WALLETCONNECT_DEEPLINK_CHOICE"));
    await page.reload();
    await choose(/Phone App/);
    await expect(body).toHaveAttribute("data-paired-app", "sample:");
    await expect(body).toHaveAttribute("data-opened-for-signing", "sample:");
  });
  for (const standalone of [false, true])
    test(`AppKit opens the phone app and waits for a signature on return (standalone=${standalone})`, async ({
      page,
    }) => {
      await page.addInitScript((installed) => {
        Object.defineProperty(navigator, "standalone", { value: installed });
        window.open = (href) => {
          const url = new URL(String(href));
          if (url.protocol === "sample:" && url.searchParams.get("uri")?.startsWith("wc:"))
            window.dispatchEvent(new Event("approve-pairing"));
          return null;
        };
      }, standalone);
      await page.goto(server.resolvedUrls!.local[0]! + "?private-link");
      const connect = page.getByRole("button", { name: "Connect", exact: true });
      await connect.tap();
      const picker = page.getByRole("alertdialog");
      const app = picker.getByRole("button", { name: /Phone App/ });
      await expect(app).toBeVisible({ timeout: 15000 });
      await expect
        .poll(async () => {
          const rect = await picker.boundingBox();
          return rect && rect.y + rect.height;
        })
        .toBeCloseTo(812, 0);
      await app.tap();
      await expect(picker).toHaveCount(0);
      await expect(page.getByText(/switch back to Critter Crumbs/)).toBeVisible();
      await expect(page.locator("body")).toHaveAttribute("data-signer", "remote");
      await page.evaluate(() => window.dispatchEvent(new Event("decline-signature")));
      await expect(page.locator(".launch-sheet .sheet-notice")).toContainText(
        "Connection wasn't confirmed"
      );
      await connect.tap();
      await expect(app).toBeVisible();
    });
});

for (const action of ["Leave burrow", "Extend"]) {
  test(`401 during ${action} lets AppKit take focus and returns to the confirmation`, async ({
    page,
  }) => {
    const leave = action === "Leave burrow";
    await page.setViewportSize({ width: leave ? 375 : 1280, height: 812 });
    const serverNow = Date.UTC(2026, 11, 12);
    const targets = [1, 2, 3].map((index) => ({
      id: "0x" + String(index).repeat(64),
      ownerAddress: "0x" + String(index).repeat(40),
      kind: "person",
      name: "Critter " + index,
      position: index - 1,
    }));
    const member = {
      address: targets[0]!.ownerAddress,
      displayName: "Critter 1",
      critterLocked: true,
      variant: 0,
    };
    const burrow = { id: "sample", name: "Sample", createdBy: member.address, serverNow };
    await page.route("**/api/me", (route) =>
      route.fulfill({ json: { ...member, serverNow, burrows: [burrow] } })
    );
    await page.route("**/api/burrows/sample", (route) =>
      route.fulfill({
        json: {
          ...burrow,
          removals: [],
          feasts: [],
          members: [{ ...member, joinedAt: serverNow, leftAt: null }],
        },
      })
    );
    await page.route("**/api/feasts/sample", (route) =>
      route.fulfill({
        json: {
          ...burrow,
          burrowId: burrow.id,
          burrowName: burrow.name,
          title: "Sample feast",
          context: "",
          kind: "people",
          phase: "gathering",
          status: "open",
          targets,
          participants: [],
          portraits: [],
          statements: [],
          participation: { written: [], scattered: [] },
          gatheringEndsAt: serverNow + 3600000,
          scatteringEndsAt: serverNow + 10800000,
        },
      })
    );
    await page.goto(
      server.resolvedUrls!.local[0]! + (leave ? "burrows/sample/critters" : "feasts/sample")
    );
    await page
      .getByRole("button", { name: leave ? "Leave this burrow" : "Extend gathering (once)" })
      .click();
    const dialog = page.getByRole("dialog");
    const confirm = dialog.getByRole("button", { name: action, exact: true });
    const input = dialog.locator("input");
    if (!leave) await input.fill((await input.getAttribute("max")) ?? "");
    const value = leave ? "" : await input.inputValue();
    await confirm.click();
    const picker = page.getByRole("alertdialog");
    await expect(picker).toBeFocused({ timeout: 15000 });
    await picker.getByRole("button", { name: /Phone App/ }).click({ trial: true });
    await page.keyboard.press("Escape");
    await expect(picker).toHaveCount(0);
    await expect(confirm).toBeFocused();
    if (!leave) await expect(input).toHaveValue(value);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
  });
}

test("a delayed directory fills the open picker without stealing focus", async ({ page }) => {
  await announceExtension(page);
  let resume!: () => void;
  const held = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route("https://api.web3modal.org/getWallets**", async (route) => {
    await held;
    await route.fallback();
  });
  try {
    await page.goto(server.resolvedUrls!.local[0]!);
    await page.getByRole("button", { name: "Connect", exact: true }).click();
    const picker = page.getByRole("alertdialog");
    const extension = picker.getByRole("button", { name: /Test Extension/ });
    await expect(extension).toBeVisible();
    await extension.focus();
    resume();
    await expect(picker.getByRole("button", { name: /Phone App/ })).toBeVisible();
    await expect(extension).toBeFocused();
  } finally {
    resume();
  }
});

test("a failed directory request can recover on the next Connect", async ({ page }) => {
  await page.route("https://api.web3modal.org/getWallets**", (route) => route.abort(), {
    times: 1,
  });
  await page.goto(server.resolvedUrls!.local[0]!);
  const connect = page.getByRole("button", { name: "Connect", exact: true });
  await connect.click();
  const picker = page.getByRole("alertdialog");
  await expect(picker).toBeFocused({ timeout: 15000 });
  await expect(picker.getByRole("button", { name: /Phone App/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await connect.click();
  await expect(picker.getByRole("button", { name: /Phone App/ })).toBeVisible();
});
