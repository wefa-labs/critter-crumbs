import { execFileSync } from "node:child_process";
import { readdir } from "node:fs/promises";
import { createNeonDatabase, deploymentStorage, type Database } from "@critter-crumbs/api";
import { ballotSchema, resultSchema, schemaUID } from "@critter-crumbs/core";

export async function checkHosted(
  env: NodeJS.ProcessEnv,
  connect: (url: string) => Pick<Database, "query" | "close"> = createNeonDatabase,
  run: (args: string[]) => void = (args) =>
    execFileSync(process.execPath, args, { env, stdio: "pipe" })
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
    const db = connect(DATABASE_URL);
    try {
      const files = (await readdir("db/migrations")).filter((name) => /^\d+_.+\.sql$/.test(name));
      const applied = new Set(
        (await db.query("select name from schema_migrations")).map((row) => row.name)
      );
      if (
        !files.length ||
        files.length !== applied.size ||
        files.some((name) => !applied.has(name))
      )
        throw new Error();
    } finally {
      await db.close();
    }
    stage = "Shutter";
    run([".scratch/server/scripts/check-shutter.js"]);
    stage = "Base schemas";
    run([".scratch/server/scripts/register-schemas.js", "--chain", "8453", "--check"]);
    console.log("Mainnet storage, authenticated Shutter and both Base schemas verified.");
  } catch {
    // Driver errors can contain connection strings and authenticated request details.
    throw new Error(`Mainnet ${stage} check failed.`);
  }
}
