import { execFileSync } from "node:child_process";
import {
  applyPlan,
  ledgerQuery,
  loadPlan,
  pendingPlan,
  verifyRecovery,
  writeConnection,
} from "../../db/additive.js";
import { createNeonDatabase, deploymentStorage, type Database } from "@critter-crumbs/api";
import { ballotSchema, resultSchema, schemaUID } from "@critter-crumbs/core";

export async function checkHosted(
  env: NodeJS.ProcessEnv,
  connect: (url: string) => Database = createNeonDatabase,
  run: (args: string[]) => void = (args) =>
    execFileSync(process.execPath, args, { env, stdio: "pipe" }),
  directory = "db/migrations",
  request: typeof fetch = fetch
) {
  if (
    env.VERCEL_ENV !== "production" &&
    !env.CC_MAINNET_TARGET &&
    env.EAS_CHAIN_ID !== "8453" &&
    env.SHUTTER_MODE !== "mainnet"
  )
    return;
  let stage = "configuration";
  try {
    const required = (name: string) => {
      const value = env[name];
      if (!value?.trim()) throw new Error();
      return value;
    };
    // Git builds have no wrapper. Pin public expectations independently of the
    // runtime settings, including the separately provisioned Neon hostname.
    const git = env.VERCEL_ENV === "production" && env.CC_MAINNET_TARGET === undefined;
    if (git) {
      if (
        !/^ep-[a-z0-9-]+(?:\.[a-z0-9-]+)+\.neon\.tech$/.test(required("MAINNET_NEON_HOST")) ||
        env.VERCEL_GIT_PROVIDER !== "github" ||
        env.VERCEL_GIT_REPO_ID !== "1352046557" ||
        !/^[a-f0-9]{40}$/.test(required("VERCEL_GIT_COMMIT_SHA")) ||
        Object.keys(env).some((key) => key.startsWith("CC_EXPECTED_")) ||
        env.SHUTTER_API_BASE !== "https://shutter-api.shutter.network"
      )
        throw new Error();
    }
    const target = git ? "production" : required("CC_MAINNET_TARGET");
    const origin = new URL(required("APP_ORIGIN"));
    const productionHost = "crittercrumbs.app";
    const hostname = origin.hostname.replace(/\.$/, "");
    const validOrigin =
      target === "production"
        ? origin.origin === `https://${productionHost}`
        : hostname !== productionHost && hostname !== `www.${productionHost}`;
    const base = new URL(required("VITE_BASE_RPC_URL"));
    const { DATABASE_URL } = deploymentStorage(env);
    if (
      !["preview", "production"].includes(target) ||
      target !== env.VERCEL_ENV ||
      (git ? "main" : required("CC_EXPECTED_BRANCH")) !== env.VERCEL_GIT_COMMIT_REF ||
      origin.protocol !== "https:" ||
      origin.origin !== env.APP_ORIGIN ||
      (!git && origin.origin !== env.CC_EXPECTED_ORIGIN) ||
      !validOrigin ||
      base.protocol !== "https:" ||
      base.username ||
      base.password ||
      base.origin !== (git ? "https://mainnet.base.org" : env.CC_EXPECTED_BASE_ORIGIN) ||
      env.EAS_CHAIN_ID !== "8453" ||
      env.SHUTTER_MODE !== "mainnet" ||
      env.EAS_ADDRESS !== "0x4200000000000000000000000000000000000021" ||
      env.EAS_BALLOT_SCHEMA_UID?.toLowerCase() !== schemaUID(ballotSchema) ||
      env.EAS_RESULT_SCHEMA_UID?.toLowerCase() !== schemaUID(resultSchema) ||
      !["0", "false"].includes(required("DEV_ENDPOINTS_ENABLED")) ||
      !env.SHUTTER_API_KEY?.trim() ||
      !DATABASE_URL ||
      new URL(DATABASE_URL).hostname !==
        required(git ? "MAINNET_NEON_HOST" : "CC_EXPECTED_NEON_HOST")
    )
      throw new Error();
    stage = "migration";
    const plan = await loadPlan(directory);
    const db = connect(DATABASE_URL);
    try {
      const rows = await db.query(ledgerQuery);
      const pending = pendingPlan(plan, rows);
      if (pending.length && !git) throw Error();
      stage = "Shutter";
      run([".scratch/server/scripts/check-shutter.js"]);
      stage = "Base schemas";
      run([".scratch/server/scripts/register-schemas.js", "--chain", "8453", "--check"]);
      if (pending.length) {
        stage = "migration credentials";
        const url = writeConnection(DATABASE_URL, required("PRODUCTION_MIGRATION_URL"));
        const token = required("NEON_RECOVERY_API_KEY");
        stage = "recovery";
        const [point] = await db.query("select pg_current_wal_lsn()::text as lsn");
        await verifyRecovery(url, token, String(point?.lsn), request);
        stage = "migration transaction";
        const writer = connect(url);
        try {
          await applyPlan(writer, plan, rows, decodeURIComponent(new URL(DATABASE_URL).username));
        } finally {
          await writer.close();
        }
        stage = "migration verification";
        if (pendingPlan(plan, await db.query(ledgerQuery)).length) throw Error();
      }
      console.log("Automatic migrations applied:", pending.length);
    } finally {
      await db.close();
    }
    console.log("Mainnet storage, authenticated Shutter and both Base schemas verified.");
  } catch {
    // Driver errors can contain connection strings and authenticated request details.
    throw new Error(`Mainnet ${stage} check failed.`);
  }
}
