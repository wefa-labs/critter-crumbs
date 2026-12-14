import {
  attestTypes,
  ballotSchema,
  buildSignInMessage,
  createLocalAccount,
  decodeBallot,
  easDomain,
  feastBytes32,
  schemaUID,
  type SignInChallenge,
} from "@critter-crumbs/core";
import { canonicalJSON, hex, record, type Feast } from "@critter-crumbs/shared";
import type { Page, Response } from "playwright/test";
import { hexToString, zeroAddress, zeroHash } from "viem";
import { connectAccount } from "./session.js";

const qaAccountName = "Local QA account";
const domain = easDomain({
  chainId: 84532,
  address: "0x4200000000000000000000000000000000000021",
});
const schema = schemaUID(ballotSchema);

export async function connectQaAccount(page: Page) {
  const configUrl = new URL("/api/dev/config", page.url()).href;
  // The development picker takes precedence over EIP-6963 when it sees the mock dev config.
  await page.route(
    configUrl,
    (route) => route.fulfill({ status: 404, json: { error: "err.generic" } }),
    { times: 1 }
  );
  await connectAccount(page, qaAccountName);
}

export async function installQaAccount(page: Page, baseURL: string, feast: Feast, index: number) {
  const { origin, protocol, hostname } = new URL(baseURL);
  const identity = feast.registration?.identity;
  if (
    protocol !== "http:" ||
    hostname !== "127.0.0.1" ||
    !identity ||
    feast.registration?.eonKey.length !== 66 ||
    !Number.isInteger(index) ||
    index < 1 ||
    index > 8
  )
    throw new Error("QA signing requires a loopback mock feast and a public rehearsal index");

  const account = createLocalAccount(`0x${index.toString(16).padStart(64, "0")}`);
  const feastPath = `/feasts/${feast.id}`;
  let nonceResponse: Response | undefined;
  page.on("response", (response) => {
    if (
      response.url() === `${origin}/api/session/nonce` &&
      response.ok() &&
      response.request().method() === "GET" &&
      response.request().frame() === page.mainFrame()
    )
      nonceResponse = response;
  });

  await page.exposeBinding("ccQaSign", async ({ frame }, method: string, params: unknown[]) => {
    const caller = new URL(frame.url());
    if (frame !== page.mainFrame() || caller.origin !== origin)
      throw new Error("QA signing is restricted to the local top-level page");

    if (
      method === "personal_sign" &&
      (caller.pathname === feastPath || caller.pathname === `${feastPath}/scatter`)
    ) {
      const [raw, address] = params;
      const nonce = nonceResponse;
      nonceResponse = undefined;
      const challenge = (await nonce?.json()) as SignInChallenge | undefined;
      const expected = challenge && buildSignInMessage(account.address, challenge);
      if (
        typeof address !== "string" ||
        address.toLowerCase() !== account.address.toLowerCase() ||
        !expected ||
        hexToString(hex(raw)) !== expected
      )
        throw new Error("QA account requires its local sign-in challenge");
      return account.signMessage(expected);
    }

    if (method === "eth_signTypedData_v4" && caller.pathname === `${feastPath}/scatter`) {
      const [address, raw] = params;
      if (
        typeof address !== "string" ||
        address.toLowerCase() !== account.address.toLowerCase() ||
        typeof raw !== "string"
      )
        throw new Error("QA account requires typed data for its own address");
      const typed = record(JSON.parse(raw));
      const message = record(typed.message);
      if (
        typed.primaryType !== "Attest" ||
        canonicalJSON(typed.domain) !== canonicalJSON(domain) ||
        canonicalJSON(record(typed.types).Attest) !== canonicalJSON(attestTypes.Attest) ||
        message.version !== 2 ||
        message.schema !== schema ||
        message.recipient !== zeroAddress ||
        message.expirationTime !== "0" ||
        message.revocable !== false ||
        message.refUID !== zeroHash ||
        typeof message.time !== "string" ||
        !/^\d+$/.test(message.time)
      )
        throw new Error("QA account requires a local off-chain scatter");
      const data = hex(message.data);
      const ballot = decodeBallot(data);
      if (
        ballot.feastId !== feastBytes32(feast.id) ||
        ballot.shutterIdentity !== identity ||
        ballot.payloadVersion !== 1
      )
        throw new Error("QA account requires a scatter for this mock feast");
      return account.signTypedData({
        domain,
        types: attestTypes,
        primaryType: "Attest",
        message: {
          version: 2,
          schema,
          recipient: zeroAddress,
          time: BigInt(message.time),
          expirationTime: 0n,
          revocable: false,
          refUID: zeroHash,
          data,
          salt: hex(message.salt, 32),
        },
      });
    }
    throw new Error("Unsupported QA account request");
  });

  await page.addInitScript(
    ({ origin, address, chainId, name }) => {
      if (location.origin !== origin || self !== top) return;
      const sign = (
        window as Window & {
          ccQaSign?: (method: string, params: unknown[]) => Promise<string>;
        }
      ).ccQaSign;
      if (!sign) throw new Error("Local QA signing bridge is missing");
      const detail = {
        info: { uuid: crypto.randomUUID(), name, rdns: "local.crittercrumbs.qa", icon: "" },
        provider: {
          async request({ method, params = [] }: { method: string; params?: unknown[] }) {
            switch (method) {
              case "eth_chainId":
                return chainId;
              case "eth_accounts":
              case "eth_requestAccounts":
                return [address];
              case "personal_sign":
              case "eth_signTypedData_v4":
                return sign(method, params);
              default:
                throw Object.assign(new Error("Unsupported QA account request"), { code: 4200 });
            }
          },
        },
      };
      window.addEventListener("eip6963:requestProvider", () => {
        window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail }));
      });
    },
    {
      origin,
      address: account.address,
      chainId: `0x${domain.chainId.toString(16)}`,
      name: qaAccountName,
    }
  );
}
