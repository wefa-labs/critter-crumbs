import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { publicPages } from "../packages/app/public-pages.ts";

const configFile = fileURLToPath(new URL("../packages/app/vite.config.ts", import.meta.url));
const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
const matches = (rule, path) => new RegExp(`^${rule.source}$`).test(path);
const pageFiles = ["app.html", "how-it-works.html", "how-it-works/why.html", "index.html"];
const vitePreloadPattern = /^<link rel="modulepreload" crossorigin href="([^"]+)">$/;
const isPortraits = (id) => id.replaceAll("\\", "/").endsWith("/spirits/portraits.ts");
const headOf = (html) => html.match(/<head>([\s\S]*?)<\/head>/)?.[1];
const preloadTags = (html) => {
  const pattern = /<link\b[^>]*\brel="modulepreload"[^>]*>/g;
  return [...html.matchAll(pattern)].map((match) => match[0]);
};
const entryScriptUrls = (html) => {
  const pattern = /<script type="module" crossorigin src="([^"]+)"/g;
  return new Set([...html.matchAll(pattern)].map((match) => match[1]));
};
const runPublicPages = (bundle) => {
  const plugin = publicPages();
  const emitted = new Map();
  const context = {
    emitFile(file) {
      emitted.set(file.fileName, file.source);
    },
  };
  plugin.generateBundle.handler.call(context, {}, bundle);
  const htmlEntries = [...emitted.entries()].filter(([name]) => name.endsWith(".html"));
  return new Map([["index.html", bundle["index.html"].source], ...htmlEntries]);
};
function sampleShell(extraHead = "") {
  return [
    "<!doctype html>",
    '<html lang="en">',
    "  <head>",
    '    <script type="module" crossorigin src="/assets/index-aaa.js"></script>',
    ...(extraHead ? [`    ${extraHead}`] : []),
    "  </head>",
    '  <body><div id="root"></div></body>',
    "</html>",
  ].join("\n");
}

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
  assert.equal(rewrite("/api/session/nonce"), undefined);

  const portraits = scripts.find((file) => Object.keys(file.modules).some(isPortraits));
  assert.ok(portraits, "Missing emitted portraits chunk");
  const chunksByFile = new Map(scripts.map((file) => [file.fileName, file]));
  const expectedPortraits = new Set();
  const collectStatic = (fileName) => {
    if (expectedPortraits.has(fileName)) return;
    const chunk = chunksByFile.get(fileName);
    if (!chunk) return;
    expectedPortraits.add(fileName);
    for (const imported of chunk.imports) collectStatic(imported);
  };
  collectStatic(portraits.fileName);

  const emittedPages = [...html.entries()].filter(([fileName]) => fileName.endsWith(".html"));
  assert.deepEqual(emittedPages.map(([fileName]) => fileName).sort(), pageFiles);
  for (const [fileName, page] of emittedPages) {
    assert.equal(typeof page, "string", `Missing built HTML for ${fileName}`);
    const head = headOf(page);
    assert.ok(head, `Missing <head> in ${fileName}`);
    const entryScripts = entryScriptUrls(head);
    assert.ok(entryScripts.size > 0, `Missing entry module script in ${fileName}`);
    const preloads = preloadTags(head).map((tag) => {
      const match = vitePreloadPattern.exec(tag);
      assert.ok(match, `Unexpected modulepreload format in ${fileName}: ${tag}`);
      return match[1];
    });
    const unique = new Set(preloads);
    assert.equal(unique.size, preloads.length, `Duplicate modulepreload in ${fileName}`);
    const portraitsHref = `/${portraits.fileName}`;
    assert.ok(preloads.includes(portraitsHref), `Missing portraits link in ${fileName}`);
    for (const chunkFile of expectedPortraits) {
      const href = `/${chunkFile}`;
      if (entryScripts.has(href)) {
        assert.ok(!preloads.includes(href), `Entry ${href} preloaded in ${fileName}`);
      } else {
        assert.ok(preloads.includes(href), `Missing preload for ${href} in ${fileName}`);
      }
    }
  }
});

test("publicPages adds no modulepreload links when the portraits chunk is absent", () => {
  const existing = '<link rel="modulepreload" crossorigin href="/assets/shared-bbb.js">';
  const bundle = {
    "index.html": { type: "asset", fileName: "index.html", source: sampleShell(existing) },
    "assets/index-aaa.js": {
      type: "chunk",
      fileName: "assets/index-aaa.js",
      imports: ["assets/shared-bbb.js"],
      modules: { "/app/src/main.ts": {} },
    },
    "assets/shared-bbb.js": {
      type: "chunk",
      fileName: "assets/shared-bbb.js",
      imports: [],
      modules: { "/app/src/shared.ts": {} },
    },
    "assets/other-ccc.js": {
      type: "chunk",
      fileName: "assets/other-ccc.js",
      imports: [],
      modules: { "/app/src/other.ts": {} },
    },
  };
  const emitted = runPublicPages(bundle);
  assert.deepEqual([...emitted.keys()].sort(), pageFiles);
  for (const [fileName, page] of emitted) {
    assert.deepEqual(preloadTags(page), [existing], `Unexpected links in ${fileName}`);
  }

  const minimalBundle = {
    "index.html": { type: "asset", fileName: "index.html", source: sampleShell() },
    "assets/index-aaa.js": {
      type: "chunk",
      fileName: "assets/index-aaa.js",
      imports: [],
      modules: { "/app/src/main.ts": {} },
    },
  };
  for (const [fileName, page] of runPublicPages(minimalBundle)) {
    assert.ok(!page.includes("modulepreload"), `Unexpected preload in ${fileName}`);
  }
});

test("publicPages preloads portraits and its transitive static imports on every page", () => {
  const existing = '<link rel="modulepreload" crossorigin href="/assets/shared-bbb.js">';
  const bundle = {
    "index.html": { type: "asset", fileName: "index.html", source: sampleShell(existing) },
    "assets/index-aaa.js": {
      type: "chunk",
      fileName: "assets/index-aaa.js",
      imports: ["assets/shared-bbb.js"],
      modules: { "/app/src/main.ts": {} },
    },
    "assets/shared-bbb.js": {
      type: "chunk",
      fileName: "assets/shared-bbb.js",
      imports: [],
      modules: { "/app/src/shared.ts": {} },
    },
    "assets/portraits-ccc.js": {
      type: "chunk",
      fileName: "assets/portraits-ccc.js",
      imports: ["assets/index-aaa.js", "assets/shared-bbb.js", "assets/species-ddd.js"],
      modules: { "/app/src/spirits/portraits.ts": {} },
    },
    "assets/species-ddd.js": {
      type: "chunk",
      fileName: "assets/species-ddd.js",
      imports: ["assets/draw-eee.js", "assets/shared-bbb.js"],
      modules: { "/app/src/portraits/garden/species.ts": {} },
    },
    "assets/draw-eee.js": {
      type: "chunk",
      fileName: "assets/draw-eee.js",
      imports: [],
      modules: { "/app/src/portraits/garden/draw.ts": {} },
    },
    "assets/lazy-fff.js": {
      type: "chunk",
      fileName: "assets/lazy-fff.js",
      imports: [],
      modules: { "/app/src/app/feast.tsx": {} },
    },
  };
  const expected = [
    existing,
    '<link rel="modulepreload" crossorigin href="/assets/portraits-ccc.js">',
    '<link rel="modulepreload" crossorigin href="/assets/species-ddd.js">',
    '<link rel="modulepreload" crossorigin href="/assets/draw-eee.js">',
  ];
  const emitted = runPublicPages(bundle);
  assert.deepEqual([...emitted.keys()].sort(), pageFiles);
  for (const [fileName, page] of emitted) {
    const head = headOf(page);
    assert.ok(head, `Missing <head> in ${fileName}`);
    assert.deepEqual(preloadTags(head), expected, `Unexpected links in ${fileName}`);
  }
});
