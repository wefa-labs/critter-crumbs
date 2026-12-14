import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";
import { ballotSchema, resultSchema, schemaUID } from "@critter-crumbs/core";

const env = {
  VERCEL_PROJECT_ID: "fixture-project",
  VERCEL_ORG_ID: "fixture-org",
  APP_ORIGIN: "https://fixture.invalid",
  SHUTTER_MODE: "chiado",
  EAS_CHAIN_ID: "84532",
  DEV_ENDPOINTS_ENABLED: "0",
  VERCEL_PLAN: "pro",
  VERCEL_REGION: "iad1",
  SHUTTER_API_BASE: "https://shutter-api.chiado.staging.shutter.network",
  VITE_BASE_RPC_URL: "https://rpc.example.com",
  VERCEL_DEPLOY_BRANCH: "fixture-not-current",
};

test("deployment CLI defaults to an offline plan without credentials or mutations", () => {
  const output = execFileSync(
    process.execPath,
    ["--import", "./scripts/no-network.mjs", "scripts/deploy.mjs"],
    { encoding: "utf8", env: {} }
  );
  expect(JSON.parse(output)).toMatchObject({ target: "preview" });
});
test("deployment CLI refuses execution before project configuration is supplied", () => {
  expect(() =>
    execFileSync(
      process.execPath,
      ["--import", "./scripts/no-network.mjs", "scripts/deploy.mjs", "--execute"],
      { encoding: "utf8", env: {}, stdio: "pipe" }
    )
  ).toThrow("Missing VERCEL_PROJECT_ID");
});
test("deployment CLI rejects incorrect runtime EAS configuration before network calls", () => {
  expect(() =>
    execFileSync(
      process.execPath,
      ["--import", "./scripts/no-network.mjs", "scripts/deploy.mjs", "--execute"],
      {
        encoding: "utf8",
        env: { ...env, EAS_ADDRESS: "0x1111111111111111111111111111111111111111" },
        stdio: "pipe",
      }
    )
  ).toThrow("EAS_ADDRESS does not match");
});
test("deployment CLI rejects a branch that differs from the configured deployment branch", () => {
  expect(() =>
    execFileSync(
      process.execPath,
      ["--import", "./scripts/no-network.mjs", "scripts/deploy.mjs", "--execute"],
      {
        encoding: "utf8",
        env: {
          ...env,
          EAS_ADDRESS: "0x4200000000000000000000000000000000000021",
          EAS_BALLOT_SCHEMA_UID: schemaUID(ballotSchema),
          EAS_RESULT_SCHEMA_UID: schemaUID(resultSchema),
        },
        stdio: "pipe",
      }
    )
  ).toThrow("Checked-out Git branch must match");
});

// Production runs on testnet until the mainnet Shutter key arrives, and only when the operator says so (docs/decisions.md, 2026-10-08).
const deploy = (args: string[], extra: Record<string, string> = {}) =>
  execFileSync(
    process.execPath,
    ["--import", "./scripts/no-network.mjs", "scripts/deploy.mjs", ...args],
    {
      encoding: "utf8",
      env: {
        ...env,
        EAS_ADDRESS: "0x4200000000000000000000000000000000000021",
        EAS_BALLOT_SCHEMA_UID: schemaUID(ballotSchema),
        EAS_RESULT_SCHEMA_UID: schemaUID(resultSchema),
        ...extra,
      },
      stdio: "pipe",
    }
  );
test("deployment CLI keeps testnet settings out of production unless --testnet is given", () => {
  expect(() => deploy(["--production", "--execute"])).toThrow("Use mainnet Shutter");
});
test("deployment CLI accepts testnet settings for production with --testnet", () => {
  expect(() => deploy(["--production", "--testnet", "--execute"])).toThrow(
    "Checked-out Git branch must match"
  );
  expect(JSON.parse(deploy(["--production", "--testnet"]))).toMatchObject({
    target: "production",
    network: "testnet",
  });
});
test("deployment CLI plans a mainnet rehearsal as a preview and requires mainnet settings", () => {
  expect(JSON.parse(deploy(["--mainnet"]))).toMatchObject({
    target: "preview",
    network: "mainnet",
  });
  expect(() => deploy(["--mainnet", "--execute"])).toThrow("Use mainnet Shutter");
  expect(() =>
    deploy(["--mainnet", "--execute"], { SHUTTER_MODE: "mainnet", EAS_CHAIN_ID: "8453" })
  ).toThrow("Checked-out Git branch must match");
  expect(() => deploy(["--mainnet", "--production"])).toThrow("--mainnet applies only to Preview");
});
test("deployment CLI refuses --testnet with mainnet settings or without --production", () => {
  expect(() =>
    deploy(["--production", "--testnet", "--execute"], {
      SHUTTER_MODE: "mainnet",
      EAS_CHAIN_ID: "8453",
    })
  ).toThrow("Use Chiado and Base Sepolia with --testnet");
  expect(() => deploy(["--testnet"])).toThrow("--testnet applies only to --production");
});

function upload(
  target: string,
  gitStatus = "",
  remoteHead = "a".repeat(40),
  repo = "git@github.com:wefa-labs/critter-crumbs.git"
) {
  const branch = target === "preview" ? "codex/mainnet-rehearsal" : "main";
  const origin =
    target === "preview" ? "https://rehearsal.example.org" : "https://www.crittercrumbs.app";
  const host = "ep-fixture-pooler.us-east-1.aws.neon.tech";
  const stub = `
    import child from "node:child_process";
    import fs from "node:fs/promises";
    import {syncBuiltinESMExports} from "node:module";
    child.execFileSync = (command, args) => {
      const branch = process.env.VERCEL_DEPLOY_BRANCH;
      if (command !== "git") throw new Error("Unexpected command");
      switch (args.join(" ")) {
        case "branch --show-current": return branch;
        case "status --porcelain=v1 --untracked-files=all": return process.env.FIXTURE_STATUS;
        case "rev-parse HEAD": return "a".repeat(40);
        case "remote get-url origin": return process.env.FIXTURE_REPO;
        case "ls-remote --exit-code --refs origin refs/heads/" + branch:
          return process.env.FIXTURE_REMOTE + "\\trefs/heads/" + branch + "\\n";
        default: throw new Error("Unexpected git command");
      }
    };
    child.spawnSync = (_, args) => { console.log(JSON.stringify(args)); return {status:0}; };
    fs.mkdir = fs.writeFile = async () => {};
    syncBuiltinESMExports();
  `;
  const args: string[] = JSON.parse(
    execFileSync(
      process.execPath,
      [
        "--import",
        "./scripts/no-network.mjs",
        "--import",
        `data:text/javascript,${encodeURIComponent(stub)}`,
        "scripts/deploy.mjs",
        target === "preview" ? "--mainnet" : "--production",
        "--execute",
      ],
      {
        encoding: "utf8",
        stdio: "pipe",
        env: {
          ...env,
          APP_ORIGIN: origin,
          FIXTURE_STATUS: gitStatus,
          FIXTURE_REMOTE: remoteHead,
          FIXTURE_REPO: repo,
          VERCEL_DEPLOY_BRANCH: branch,
          MAINNET_NEON_HOST: host,
          SHUTTER_MODE: "mainnet",
          SHUTTER_API_BASE: "https://shutter-api.shutter.network",
          EAS_CHAIN_ID: "8453",
          EAS_ADDRESS: "0x4200000000000000000000000000000000000021",
          EAS_BALLOT_SCHEMA_UID: schemaUID(ballotSchema),
          EAS_RESULT_SCHEMA_UID: schemaUID(resultSchema),
        },
      }
    )
  );
  return { args, branch, origin, host };
}

test.each([
  ["preview", " M scripts/deploy.mjs"],
  ["production", "A  api/new.ts"],
  ["preview", "?? api/unreviewed.ts"],
])("mainnet %s refuses uncommitted files (%s)", (target, status) => {
  expect(() => upload(target, status)).toThrow("clean checkout");
});

test.each([
  "preview",
  "production",
])("mainnet %s refuses a local commit ahead of origin", (target) => {
  expect(() => upload(target, "", "b".repeat(40))).toThrow("remote branch");
});

test("a matching branch on a fork cannot authorize a mainnet upload", () => {
  expect(() =>
    upload("preview", "", "a".repeat(40), "https://github.com/fork/critter-crumbs.git")
  ).toThrow("wefa-labs/critter-crumbs");
});

test.each([
  "preview",
  "production",
])("mainnet %s sends only public expectations to the hosted build", (target) => {
  const { args, branch, origin, host } = upload(target);
  expect(args).toEqual([
    "deploy",
    "--yes",
    "--local-config",
    ".scratch/deployment/vercel.json",
    "--meta",
    "githubDeployment=1",
    "--meta",
    `githubCommitRef=${branch}`,
    "--build-env",
    `CC_MAINNET_TARGET=${target}`,
    "--build-env",
    `CC_EXPECTED_BRANCH=${branch}`,
    "--build-env",
    `CC_EXPECTED_ORIGIN=${origin}`,
    "--build-env",
    "CC_EXPECTED_BASE_ORIGIN=https://rpc.example.com",
    "--build-env",
    `CC_EXPECTED_NEON_HOST=${host}`,
    ...(target === "production" ? ["--prod"] : []),
  ]);
});
