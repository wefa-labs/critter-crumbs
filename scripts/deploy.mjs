import { mkdir, readFile, writeFile } from "node:fs/promises";
import { execFileSync, spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { ballotSchema, resultSchema, schemaUID } from "@critter-crumbs/core";

const args = process.argv.slice(2);
const execute = args.includes("--execute");
const target = args.includes("--production") ? "production" : "preview";
const testnet = args.includes("--testnet");
const mainnetPreview = args.includes("--mainnet");
if (
  new Set(args).size !== args.length ||
  args.some((arg) => !["--execute", "--production", "--testnet", "--mainnet"].includes(arg))
)
  throw new Error(
    "Usage: deploy [--production [--testnet] | --mainnet] [--execute]. Default: print plan only."
  );
if (testnet && target !== "production") throw new Error("--testnet applies only to --production.");
if (mainnetPreview && target === "production")
  throw new Error("--mainnet applies only to Preview.");
const network = mainnetPreview || (target === "production" && !testnet) ? "mainnet" : "testnet";
const steps = [
  "Confirm Vercel project, target-scoped environment variables and exact APP_ORIGIN.",
  "Run the full check and build; review the changes.",
  "Run migrations serially against the intended Neon branch.",
  "Register missing EAS schemas separately.",
  ...(network === "mainnet"
    ? [
        "Generate the document CSP and upload with public target expectations.",
        "Require the protected build to verify storage, authenticated Shutter and both Base schemas before publication.",
      ]
    : ["Check the schemas and Shutter locally, then generate the document CSP and deploy."]),
];
if (!execute)
  console.log(
    JSON.stringify(
      {
        target,
        network,
        steps,
        execution:
          "Add --execute only after the setup guide is complete. This wrapper does not migrate, seed, provision variables or register schemas.",
      },
      null,
      2
    )
  );
else {
  const required = (name) => {
    if (!process.env[name]) throw new Error(`Missing ${name}`);
    return process.env[name];
  };
  for (const name of ["VERCEL_PROJECT_ID", "VERCEL_ORG_ID", "APP_ORIGIN"]) required(name);
  const origin = new URL(required("APP_ORIGIN"));
  if (origin.protocol !== "https:" || origin.origin !== process.env.APP_ORIGIN)
    throw new Error("APP_ORIGIN must be an exact HTTPS origin without a trailing slash.");
  if (testnet && (process.env.SHUTTER_MODE !== "chiado" || process.env.EAS_CHAIN_ID !== "84532"))
    throw new Error("Use Chiado and Base Sepolia with --testnet.");
  if (process.env.SHUTTER_MODE !== (network === "mainnet" ? "mainnet" : "chiado"))
    throw new Error(
      network === "mainnet"
        ? "Use mainnet Shutter for this deployment."
        : "Use Chiado for this deployment."
    );
  if (process.env.EAS_CHAIN_ID !== (network === "mainnet" ? "8453" : "84532"))
    throw new Error("EAS_CHAIN_ID does not match the deployment target.");
  for (const [name, expected] of Object.entries({
    EAS_ADDRESS: "0x4200000000000000000000000000000000000021",
    EAS_BALLOT_SCHEMA_UID: schemaUID(ballotSchema),
    EAS_RESULT_SCHEMA_UID: schemaUID(resultSchema),
  })) {
    if (required(name).toLowerCase() !== expected)
      throw new Error(`${name} does not match the runtime contract.`);
  }
  const branch = execFileSync("git", ["branch", "--show-current"], { encoding: "utf8" }).trim();
  if (!branch || branch !== required("VERCEL_DEPLOY_BRANCH"))
    throw new Error(
      "Checked-out Git branch must match VERCEL_DEPLOY_BRANCH and its scoped Vercel variables."
    );
  if (!["0", "false"].includes(required("DEV_ENDPOINTS_ENABLED")))
    throw new Error("Hosted dev endpoints must be disabled.");
  if (required("VERCEL_PLAN") !== "pro")
    throw new Error(
      "The current API exceeds Hobby function limits. A reviewed packaging change is required for Hobby."
    );
  const region = required("VERCEL_REGION");
  if (!/^[a-z]{3}[1-9]$/.test(region))
    throw new Error("Choose the Vercel function region nearest Neon.");
  const publicOrigin = (name) => {
    const url = new URL(required(name));
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.hostname.endsWith(".invalid")
    )
      throw new Error(`Invalid public endpoint: ${name}`);
    return url.origin;
  };
  const shutterOrigin = publicOrigin("SHUTTER_API_BASE"),
    baseOrigin = publicOrigin("VITE_BASE_RPC_URL");
  const run = (command, parameters) => {
    const result = spawnSync(command, parameters, {
      stdio: "inherit",
      env: { ...process.env, VERCEL_TELEMETRY_DISABLED: "1" },
    });
    if (result.error || result.status !== 0)
      throw new Error("Deployment step failed; no subsequent step was run.");
  };
  const binding = [];
  if (network === "mainnet") {
    const git = (...args) => {
      try {
        return execFileSync("git", args, { encoding: "utf8", stdio: "pipe" }).trim();
      } catch {
        throw new Error("Cannot verify the checkout and remote branch for mainnet.");
      }
    };
    if (git("status", "--porcelain=v1", "--untracked-files=all"))
      throw new Error("Mainnet uploads require a clean checkout, including untracked files.");
    const remote = git("remote", "get-url", "origin").replace(/\.git$/, "");
    const github = ["git@github.com:", "https://github.com/", "ssh://git@github.com/"];
    if (!github.some((prefix) => remote === prefix + "wefa-labs/critter-crumbs"))
      throw new Error("Mainnet requires origin to point to wefa-labs/critter-crumbs on GitHub.");
    const ref = `refs/heads/${branch}`;
    const head = git("rev-parse", "HEAD");
    if (git("ls-remote", "--exit-code", "--refs", "origin", ref) !== `${head}\t${ref}`)
      throw new Error("HEAD must match the reviewed remote branch on origin.");
    const host = required("MAINNET_NEON_HOST");
    if (!/^ep-[a-z0-9-]+(?:\.[a-z0-9-]+)+\.neon\.tech$/.test(host))
      throw new Error("MAINNET_NEON_HOST must be a public Neon endpoint hostname.");
    if (required("SHUTTER_API_BASE") !== "https://shutter-api.shutter.network")
      throw new Error("Use the mainnet Shutter API origin.");
    binding.push("--meta", "githubDeployment=1", "--meta", `githubCommitRef=${branch}`);
    for (const [name, value] of Object.entries({
      CC_MAINNET_TARGET: target,
      CC_EXPECTED_BRANCH: branch,
      CC_EXPECTED_ORIGIN: origin.origin,
      CC_EXPECTED_BASE_ORIGIN: baseOrigin,
      CC_EXPECTED_NEON_HOST: host,
    }))
      binding.push("--build-env", `${name}=${value}`);
  } else {
    run("bun", ["run", "register-schemas", "--check"]);
    run("bun", ["run", "check:shutter"]);
  }
  const config = JSON.parse(await readFile("vercel.json", "utf8"));
  const csp = config.headers
    .flatMap((rule) => rule.headers)
    .find((header) => header.key === "Content-Security-Policy");
  const changes = new Map([
    ["https://shutter-api.chiado.staging.shutter.network", shutterOrigin],
    ["https://sepolia.base.org", baseOrigin],
  ]);
  const directives = csp?.value.split("; ");
  const connect = directives?.findIndex((part) => part.startsWith("connect-src ")) ?? -1;
  const sources = directives?.[connect]?.split(" ") ?? [];
  if (!csp || !directives || [...changes.keys()].some((source) => !sources.includes(source)))
    throw new Error("Review the changed CSP connect-src before deployment.");
  directives[connect] = sources.map((source) => changes.get(source) ?? source).join(" ");
  csp.value = directives.join("; ");
  config.regions = [region];
  await mkdir(".scratch/deployment", { recursive: true });
  const path = ".scratch/deployment/vercel.json";
  await writeFile(path, `${JSON.stringify(config, null, 2)}\n`);
  run(resolve("node_modules/.bin/vercel"), [
    "deploy",
    "--yes",
    "--local-config",
    path,
    ...binding,
    ...(target === "production" ? ["--prod"] : []),
  ]);
}
