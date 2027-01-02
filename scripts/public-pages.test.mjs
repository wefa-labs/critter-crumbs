import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const configFile = fileURLToPath(new URL("../packages/app/vite.config.ts", import.meta.url));
const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
const matches = (rule, path) => new RegExp(`^${rule.source}$`).test(path);

test("the production build and Vercel routes expose only the three public pages to search", async () => {
  const result = await build({ configFile, logLevel: "silent", build: { write: false } });
  assert.ok("output" in result);
  const html = new Map(
    result.output
      .filter((file) => file.type === "asset")
      .map((file) => [file.fileName, file.source])
  );
  const rewrite = (path) => vercel.rewrites.find((rule) => matches(rule, path))?.destination;
  const origin = "https://crittercrumbs.app";
  const publicPaths = ["/", "/how-it-works", "/how-it-works/why"];
  const scripts = result.output.filter((file) => file.type === "chunk");
  // A late icon import can be cancelled when WebKit navigates away from Connect.
  const picker = scripts.find((file) =>
    Object.keys(file.modules).some((id) => id.endsWith("/app/walletconnect-runtime.ts"))
  );
  assert.ok(
    picker && Object.keys(picker.modules).some((id) => id.endsWith("/icons/PhWallet.mjs")),
    "Connect must contain its fallback icon"
  );
  for (const path of publicPaths) {
    const destination = path === "/" ? "/index.html" : rewrite(path);
    const page = html.get(destination?.slice(1));
    assert.equal(typeof page, "string", `Missing built HTML for ${path}`);
    assert.ok(page.includes(`rel="canonical" href="${origin}${path}"`));
    assert.ok(page.includes('<meta property="og:image"'));
    const description = page.match(/<meta name="description" content="([^"]+)"/)?.[1];
    assert.ok(description, `Missing description for ${path}`);
    assert.ok(
      !scripts.some((file) => file.code.includes(description)),
      `Build-only description for ${path} shipped in browser JavaScript`
    );
    assert.ok(page.includes('<main class="public-page">'));
    assert.ok(!page.includes("noindex"));
  }

  const sitemap = html.get("sitemap.xml");
  assert.equal(typeof sitemap, "string");
  assert.deepEqual(
    [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]),
    publicPaths.map((path) => origin + path)
  );

  for (const path of [
    "/burrows/example",
    "/burrows/example/",
    "/feasts/example/read",
    "/feasts/example/read/",
  ]) {
    const shell = html.get(rewrite(path)?.slice(1));
    assert.equal(typeof shell, "string", `Missing app shell for ${path}`);
    assert.ok(shell.includes('<meta name="robots" content="noindex">'));
    assert.ok(!shell.includes('rel="canonical"'));
    assert.ok(
      vercel.headers
        .filter((rule) =>
          rule.headers.some((header) => header.key === "X-Robots-Tag" && header.value === "noindex")
        )
        .some((rule) => matches(rule, path)),
      `Missing noindex response header for ${path}`
    );
  }
  assert.equal(rewrite("/api/session/nonce"), "/api");
  assert.equal(rewrite("/api/unfiled"), undefined);
});
