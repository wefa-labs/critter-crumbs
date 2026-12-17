import { expect, test } from "vitest";
import { readdir, readFile } from "node:fs/promises";
import { ballotSchema, resultSchema, schemaUID } from "@critter-crumbs/core";
import { checkHosted } from "../../scripts/deployment/hosted.js";

test("only the root build runs the hosted checks before Vite", async () => {
  const { buildCommand } = JSON.parse(await readFile("vercel.json", "utf8"));
  const { scripts } = JSON.parse(await readFile("package.json", "utf8"));
  expect(buildCommand).toMatch(/\.vercel\/bun\/bin\/bun run build:hosted$/);
  expect(scripts["build:hosted"]).toContain(
    "bun run compile:server && node .scratch/server/scripts/check-hosted.js && vite build"
  );
  expect(scripts["vercel-build"]).toMatch(/\.vercel\/bun\/bin\/bun run build$/);
  expect(scripts.build).not.toContain("check-hosted");
});

const preview = {
  VERCEL_ENV: "preview",
  VERCEL_GIT_COMMIT_REF: "codex/mainnet-rehearsal",
  CC_MAINNET_TARGET: "preview",
  CC_EXPECTED_BRANCH: "codex/mainnet-rehearsal",
  CC_EXPECTED_ORIGIN: "https://rehearsal.example.org",
  CC_EXPECTED_BASE_ORIGIN: "https://mainnet.base.org",
  CC_EXPECTED_NEON_HOST: "ep-preview-pooler.us-east-1.aws.neon.tech",
  APP_ORIGIN: "https://rehearsal.example.org",
  REHEARSAL_DATABASE_URL: "postgres://member@ep-preview-pooler.us-east-1.aws.neon.tech/group",
  REHEARSAL_SESSION_SECRET: "preview-fixture-only".repeat(2),
  DEV_ENDPOINTS_ENABLED: "0",
  SHUTTER_MODE: "mainnet",
  SHUTTER_API_BASE: "https://shutter-api.shutter.network",
  SHUTTER_API_KEY: "fixture-key",
  EAS_CHAIN_ID: "8453",
  EAS_ADDRESS: "0x4200000000000000000000000000000000000021",
  EAS_BALLOT_SCHEMA_UID: schemaUID(ballotSchema),
  EAS_RESULT_SCHEMA_UID: schemaUID(resultSchema),
  VITE_BASE_RPC_URL: "https://mainnet.base.org",
};

const noConnection = () => {
  throw new Error("Unexpected database connection");
};

test.each([
  { VERCEL_ENV: "production" },
  { VERCEL_GIT_COMMIT_REF: "other" },
  { CC_MAINNET_TARGET: "" },
  { APP_ORIGIN: "https://other.example.org" },
  { EAS_CHAIN_ID: "84532", SHUTTER_MODE: "chiado" },
  { EAS_RESULT_SCHEMA_UID: preview.EAS_BALLOT_SCHEMA_UID },
  { VITE_BASE_RPC_URL: "https://sepolia.base.org" },
  { DEV_ENDPOINTS_ENABLED: "1" },
  { CC_EXPECTED_NEON_HOST: "ep-shared.us-east-1.aws.neon.tech" },
  { SHUTTER_API_KEY: "" },
])("refuses mainnet configuration drift before contacting services (%#)", async (changes) => {
  await expect(checkHosted({ ...preview, ...changes }, noConnection)).rejects.toThrow(
    /configuration/
  );
});

test.each([
  "https://crittercrumbs.app",
  "https://crittercrumbs.app:8443",
  "https://crittercrumbs.app.",
  "https://www.crittercrumbs.app",
  "https://www.crittercrumbs.app.",
])("Preview refuses the production hostname at %s", async (origin) => {
  await expect(
    checkHosted({ ...preview, APP_ORIGIN: origin, CC_EXPECTED_ORIGIN: origin }, noConnection)
  ).rejects.toThrow("configuration");
});

const ledger = (await readdir("db/migrations"))
  .filter((name) => name.endsWith(".sql"))
  .map((name) => ({ name }));
const database =
  (rows = ledger) =>
  () => ({
    async query(sql: string) {
      expect(sql).toBe("select name from schema_migrations");
      return rows;
    },
    async close() {},
  });
test("a pending migration blocks publication before the network checks", async () => {
  await expect(checkHosted(preview, database(ledger.slice(1)))).rejects.toThrow("migration");
});
test("both hosted targets run authenticated Shutter and read-only Base checks", async () => {
  const { REHEARSAL_DATABASE_URL, REHEARSAL_SESSION_SECRET, ...common } = preview;
  const production = {
    ...common,
    VERCEL_ENV: "production",
    CC_MAINNET_TARGET: "production",
    VERCEL_GIT_COMMIT_REF: "main",
    CC_EXPECTED_BRANCH: "main",
    APP_ORIGIN: "https://crittercrumbs.app",
    CC_EXPECTED_ORIGIN: "https://crittercrumbs.app",
    CC_EXPECTED_NEON_HOST: "ep-production-pooler.us-east-1.aws.neon.tech",
    PRODUCTION_DATABASE_URL: REHEARSAL_DATABASE_URL.replace("ep-preview", "ep-production"),
    PRODUCTION_SESSION_SECRET: REHEARSAL_SESSION_SECRET.replace("preview", "production"),
  };
  const alias = "https://www.crittercrumbs.app";
  await expect(
    checkHosted({ ...production, APP_ORIGIN: alias, CC_EXPECTED_ORIGIN: alias }, noConnection)
  ).rejects.toThrow("configuration");
  for (const env of [preview, production]) {
    const checks: string[][] = [];
    await checkHosted(env, database(), (args) => {
      checks.push(args);
    });
    expect(checks).toEqual([
      [".scratch/server/scripts/check-shutter.js"],
      [".scratch/server/scripts/register-schemas.js", "--chain", "8453", "--check"],
    ]);
    await expect(checkHosted({ ...env, SHUTTER_API_KEY: "" }, database())).rejects.toThrow(
      "configuration"
    );
    await expect(
      checkHosted(env, database(), () => {
        throw new Error("sensitive upstream details");
      })
    ).rejects.toThrow(/^Mainnet Shutter check failed\.$/);
  }
});
