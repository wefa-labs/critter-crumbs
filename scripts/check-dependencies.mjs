// Checks every dependency against the reviewed allowlists. With --refresh it first rewrites the
// allowlist entries of bumped versions (scripts/dependency-refresh.mjs), refusing any licence
// change, then checks the result: `bun scripts/check-dependencies.mjs --refresh`.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const json = (file) => JSON.parse(readFileSync(path.resolve(root, file), "utf8"));
const lock = Bun.JSONC.parse(readFileSync(path.resolve(root, "bun.lock"), "utf8"));
const overrides = json("scripts/dev-overrides.json");
const manifests = [
  "package.json",
  ...["shared", "core", "app", "api"].map((name) => `packages/${name}/package.json`),
];
const noticeSha256 = (item) =>
  createHash("sha256")
    .update(
      readFileSync(
        path.resolve(
          root,
          item.notice ? `node_modules/${item.name}/${item.notice}` : item.sourceNotice
        )
      )
    )
    .digest("hex");
if (process.argv.includes("--refresh")) await refresh();
const runtime = json("scripts/runtime-dependencies.json");
const dev = json("scripts/dev-dependencies.json");
const found = new Map();
const fail = (message) => {
  throw new Error(message);
};
const permissive = new Set([
  "MIT",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "ISC",
  "OFL-1.1",
  "(MIT OR Apache-2.0)",
]);
const approvedLicences = new Map([
  ["@reown/appkit", "Reown Community License"],
  ["@reown/appkit-controllers", "Reown Community License"],
  ["@walletconnect/ethereum-provider", "WalletConnect Community License"],
]);
for (const file of manifests) {
  const manifest = json(file);
  for (const [name, version] of Object.entries(manifest.dependencies ?? {})) {
    if (!/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version))
      fail(`${file}: ${name} must use an exact version.`);
    if (name.startsWith("@critter-crumbs/")) continue;
    if (found.has(name) && found.get(name) !== version)
      fail(`${name} has conflicting runtime versions.`);
    found.set(name, version);
  }
  for (const [name, version] of Object.entries(manifest.devDependencies ?? {})) {
    if (dev[name] !== version)
      fail(`${file}: unreviewed development dependency ${name}@${version}.`);
  }
}
if (found.size !== runtime.length) fail("Runtime dependencies differ from the reviewed §11 list.");
for (const item of runtime) {
  if (found.get(item.name) !== item.version) fail(`Unreviewed version of ${item.name}.`);
  const directory = `node_modules/${item.name}`;
  const installed = json(`${directory}/package.json`);
  if (installed.version !== item.version || installed.license !== item.manifestLicense)
    fail(`${item.name}: installed metadata changed.`);
  const approvedException =
    approvedLicences.get(item.name) === item.license &&
    installed.license === "SEE LICENSE IN LICENSE.md";
  if (!approvedException && (!permissive.has(item.license) || !permissive.has(installed.license)))
    fail(`${item.name}: licence requires human review.`);
  if (noticeSha256(item) !== item.noticeSha256)
    fail(`${item.name}: own licence changed; verify it again.`);
  const locked = lock.packages[item.name];
  if (locked?.[0] !== `${item.name}@${item.version}` || locked.at(-1) !== item.integrity)
    fail(`${item.name}: archive integrity differs from measured evidence.`);
  if (!(item.gzipArchiveBytes > 0)) fail(`${item.name}: missing gzip measurement.`);
}
const rootManifest = json("package.json");
if (JSON.stringify(rootManifest.overrides) !== JSON.stringify(overrides))
  fail("Development overrides differ from the reviewed list.");
if (
  JSON.stringify(Object.entries(rootManifest.devDependencies).sort()) !==
  JSON.stringify(Object.entries(dev).sort())
)
  fail("Development dependencies differ from the reviewed list.");
// A patch changes what an archive installs, so it is reviewed evidence like the archive itself.
const patched = [
  ...runtime.filter((item) => item.patch),
  {
    name: "@mapbox/node-pre-gyp",
    version: "2.0.3",
    patch: "patches/@mapbox%2Fnode-pre-gyp@2.0.3.patch",
    patchSha256: "4a3be6b96cbb9104fcbcfa80ce16f647f09970a7c674bd5090b0601389f212be",
  },
];
const reviewedPatches = Object.fromEntries(
  patched.map((item) => [`${item.name}@${item.version}`, item.patch])
);
if (
  JSON.stringify(Object.entries(rootManifest.patchedDependencies ?? {}).sort()) !==
  JSON.stringify(Object.entries(reviewedPatches).sort())
)
  fail("Patched dependencies differ from the reviewed list.");
for (const item of patched) {
  if (
    createHash("sha256")
      .update(readFileSync(path.resolve(root, item.patch)))
      .digest("hex") !== item.patchSha256
  )
    fail(`${item.name}: patch changed; review it again.`);
}
console.log(
  `${runtime.length} exact runtime dependencies: licences, archive integrity, and gzip evidence verified; ${patched.length} reviewed ${patched.length === 1 ? "patch" : "patches"}.`
);

async function refresh() {
  const { refreshAllowlists, RefreshRefused } = await import("./dependency-refresh.mjs");
  const runtimeVersions = new Map();
  for (const file of manifests) {
    for (const [name, version] of Object.entries(json(file).dependencies ?? {}))
      if (!name.startsWith("@critter-crumbs/")) runtimeVersions.set(name, version);
  }
  const npm = (...args) =>
    JSON.parse(
      execFileSync("npm", [...args, "--json"], {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "inherit"],
      })
    );
  try {
    const result = await refreshAllowlists(
      {
        runtime: json("scripts/runtime-dependencies.json"),
        dev: json("scripts/dev-dependencies.json"),
        runtimeVersions,
        devVersions: json("package.json").devDependencies,
      },
      {
        installed: (name) => json(`node_modules/${name}/package.json`),
        noticeSha256,
        lockIntegrity: (name) => lock.packages[name]?.at(-1),
        registryLicense: async (name, version) => npm("view", `${name}@${version}`, "license"),
        registryArchive: async (name, version) => npm("pack", `${name}@${version}`, "--dry-run")[0],
      }
    );
    writeFileSync(
      path.resolve(root, "scripts/runtime-dependencies.json"),
      `${JSON.stringify(result.runtime, null, 2)}\n`
    );
    writeFileSync(
      path.resolve(root, "scripts/dev-dependencies.json"),
      `${JSON.stringify(result.dev, null, 2)}\n`
    );
    for (const change of result.changes)
      console.log(
        `refreshed ${change.kind} ${change.name} ${change.from} -> ${change.to} (${change.license}${change.gzipArchiveBytes ? `, ${change.gzipArchiveBytes} gzip archive bytes` : ""})`
      );
    if (!result.changes.length) console.log("refresh: no bumped versions");
  } catch (error) {
    if (!(error instanceof RefreshRefused)) throw error;
    console.error(`refresh refused: ${error.message}`);
    process.exit(1);
  }
}
