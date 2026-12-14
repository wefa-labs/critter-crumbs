import { createEasReader, easDomain, type EasConfig } from "@critter-crumbs/core";
import { hex, parseAddress, parseDevEndpointsEnabled } from "@critter-crumbs/shared";
import type { IncomingMessage, ServerResponse } from "node:http";
import { createApi } from "./api.js";
import { createNeonDatabase } from "./database.js";
import { nodeHandler, responseHeaders } from "./http.js";
import { serverTimelock } from "./timelock.js";
import { mainnetEns } from "./ens.js";
import { createServerClock } from "./clock.js";
const clock = createServerClock();
let handler: ReturnType<typeof nodeHandler> | undefined;
export function deploymentStorage(env: NodeJS.ProcessEnv) {
  if (env.SHUTTER_MODE !== "mainnet" && env.EAS_CHAIN_ID !== "8453")
    return { DATABASE_URL: env.DATABASE_URL, SESSION_SECRET: env.SESSION_SECRET };
  if (env.SHUTTER_MODE !== "mainnet" || env.EAS_CHAIN_ID !== "8453")
    throw new Error("Base requires mainnet Shutter.");
  if (env.VERCEL_ENV !== "production" && env.VERCEL_ENV !== "preview")
    throw new Error("Unknown mainnet target.");
  const production = env.VERCEL_ENV === "production";
  const scope = production ? "PRODUCTION" : "REHEARSAL";
  const other = production ? "REHEARSAL" : "PRODUCTION";
  const database = env[`${scope}_DATABASE_URL`];
  const secret = env[`${scope}_SESSION_SECRET`];
  if (
    !secret ||
    secret.trim().length < 32 ||
    secret === env.SESSION_SECRET ||
    env[`${other}_SESSION_SECRET`]
  )
    throw new Error("Use an independent session secret for this target.");
  // Different roles and pooled/direct URLs can still reach the same Neon branch.
  const endpoint = (url: string) => new URL(url).hostname.replace(/-pooler\./, ".");
  if (
    !database ||
    env[`${other}_DATABASE_URL`] ||
    (env.DATABASE_URL && endpoint(database) === endpoint(env.DATABASE_URL))
  )
    throw new Error("Use an independent Neon endpoint for this target.");
  return { DATABASE_URL: database, SESSION_SECRET: secret };
}
export function deploymentOrigin(env: {
  APP_ORIGIN?: string;
  VERCEL_ENV?: string;
  VERCEL_URL?: string;
}) {
  if (env.APP_ORIGIN) return env.APP_ORIGIN;
  if (env.VERCEL_ENV === "preview" && /^[a-z0-9-]+\.vercel\.app$/.test(env.VERCEL_URL ?? ""))
    return `https://${env.VERCEL_URL}`;
}
export default async function runtime(
  request: IncomingMessage,
  response: ServerResponse
): Promise<void> {
  try {
    if (!handler) {
      const origin = deploymentOrigin(process.env);
      const { DATABASE_URL, SESSION_SECRET } = deploymentStorage(process.env);
      const {
        BASE_RPC_URL,
        SHUTTER_API_BASE,
        MAINNET_RPC_URL,
        SHUTTER_MODE,
        MOCK_SECRET,
        NODE_ENV,
        EAS_CHAIN_ID,
        EAS_ADDRESS,
        EAS_BALLOT_SCHEMA_UID,
        EAS_RESULT_SCHEMA_UID,
        DEV_ENDPOINTS_ENABLED,
        SHUTTER_API_KEY,
        SHUTTER_RPC_URL,
        SHUTTER_REGISTRY_ADDRESS,
        SHUTTER_KEY_BROADCAST_ADDRESS,
        SHUTTER_REGISTRANT_ADDRESS,
      } = process.env;
      if (!DATABASE_URL || !SESSION_SECRET || !origin)
        throw new Error("Missing server configuration");
      if (SHUTTER_MODE === "mainnet" && (!SHUTTER_API_KEY?.trim() || !process.env.APP_ORIGIN))
        throw new Error("Missing mainnet configuration");
      const connectOrigins = [BASE_RPC_URL, SHUTTER_API_BASE].filter((value): value is string =>
        Boolean(value)
      );
      const eas: EasConfig | undefined =
        EAS_CHAIN_ID && EAS_ADDRESS && EAS_BALLOT_SCHEMA_UID
          ? {
              chainId: Number(EAS_CHAIN_ID) as EasConfig["chainId"],
              address: parseAddress(EAS_ADDRESS),
              ballotSchemaUid: hex(EAS_BALLOT_SCHEMA_UID, 32),
            }
          : undefined;
      if (eas) easDomain(eas);
      const db = createNeonDatabase(DATABASE_URL);
      const timelock = serverTimelock(db, clock.now, {
        mode: SHUTTER_MODE || "mock",
        production: NODE_ENV === "production",
        ...(MOCK_SECRET ? { mockSecret: MOCK_SECRET } : {}),
        ...(SHUTTER_API_KEY ? { apiKey: SHUTTER_API_KEY } : {}),
        ...(SHUTTER_API_BASE ? { apiBase: SHUTTER_API_BASE } : {}),
        ...(SHUTTER_RPC_URL ? { rpcUrl: SHUTTER_RPC_URL } : {}),
        ...(SHUTTER_REGISTRY_ADDRESS ? { registry: SHUTTER_REGISTRY_ADDRESS } : {}),
        ...(SHUTTER_KEY_BROADCAST_ADDRESS ? { keyBroadcast: SHUTTER_KEY_BROADCAST_ADDRESS } : {}),
        ...(SHUTTER_REGISTRANT_ADDRESS ? { registrant: SHUTTER_REGISTRANT_ADDRESS } : {}),
      });
      const resultReader =
        eas && BASE_RPC_URL && EAS_RESULT_SCHEMA_UID
          ? createEasReader({
              ...eas,
              resultSchemaUid: hex(EAS_RESULT_SCHEMA_UID, 32),
              rpcUrl: BASE_RPC_URL,
            })
          : undefined;
      handler = nodeHandler(
        createApi({
          db,
          timelock,
          ...(resultReader ? { resultReader } : {}),
          ...(eas ? { eas } : {}),
          sessionSecret: SESSION_SECRET,
          origin,
          clock: clock.now,
          connectOrigins,
          ...(MAINNET_RPC_URL ? { ens: mainnetEns(MAINNET_RPC_URL) } : {}),
          dev: {
            enabled: parseDevEndpointsEnabled(DEV_ENDPOINTS_ENABLED),
            production: NODE_ENV === "production",
            mode: SHUTTER_MODE || "mock",
            setTime: clock.setTime,
            clockOffset: clock.offset,
            releaseKey(identity) {
              if ("release" in timelock && typeof timelock.release === "function")
                timelock.release(identity);
              else throw new Error("Mock release is unavailable");
            },
          },
        }),
        clock.now
      );
    }
    await handler(request, response);
  } catch {
    response.writeHead(503, responseHeaders());
    response.end(JSON.stringify({ error: "err.storeUnreachable", serverNow: clock.now() }));
  }
}
