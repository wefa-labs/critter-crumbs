import { expect, test } from "vitest";
import { deploymentOrigin, deploymentStorage } from "../../packages/api/src/runtime.js";

const shared = {
  DATABASE_URL: "postgres://test@ep-beta-pooler.us-east-1.aws.neon.tech/beta",
  SESSION_SECRET: "testnet-fixture-only".repeat(2),
};
test("mainnet never inherits testnet storage or accepts its session cookies", () => {
  expect(deploymentStorage(shared)).toEqual(shared);
  const preview = {
    ...shared,
    SHUTTER_MODE: "mainnet",
    EAS_CHAIN_ID: "8453",
    VERCEL_ENV: "preview",
  };
  expect(() => deploymentStorage(preview)).toThrow();
  const scoped = {
    ...preview,
    REHEARSAL_DATABASE_URL:
      "postgres://rehearsal@ep-rehearsal-pooler.us-east-1.aws.neon.tech/group",
    REHEARSAL_SESSION_SECRET: "preview-fixture-only".repeat(2),
  };
  expect(deploymentStorage(scoped)).toEqual({
    DATABASE_URL: scoped.REHEARSAL_DATABASE_URL,
    SESSION_SECRET: scoped.REHEARSAL_SESSION_SECRET,
  });
  expect(() => deploymentStorage({ ...scoped, VERCEL_ENV: "production" })).toThrow();
  expect(() =>
    deploymentStorage({ ...scoped, REHEARSAL_SESSION_SECRET: shared.SESSION_SECRET })
  ).toThrow();
  expect(() => deploymentStorage({ ...scoped, REHEARSAL_SESSION_SECRET: "short" })).toThrow();
  expect(() =>
    deploymentStorage({
      ...scoped,
      REHEARSAL_DATABASE_URL: "postgres://other@ep-beta.us-east-1.aws.neon.tech/beta",
    })
  ).toThrow();
});

test("a preview accepts its exact deployment URL when no origin was configured", () => {
  expect(
    deploymentOrigin({
      VERCEL_ENV: "preview",
      VERCEL_URL: "critter-crumbs-preview.vercel.app",
    })
  ).toBe("https://critter-crumbs-preview.vercel.app");
  expect(
    deploymentOrigin({
      VERCEL_ENV: "preview",
      VERCEL_URL: "critter-crumbs-preview.vercel.app/extra",
    })
  ).toBeUndefined();
});

test("the configured origin wins, and production requires it", () => {
  const VERCEL_URL = "critter-crumbs-prod.vercel.app";
  expect(deploymentOrigin({ VERCEL_ENV: "production", VERCEL_URL })).toBeUndefined();
  expect(
    deploymentOrigin({
      VERCEL_ENV: "preview",
      VERCEL_URL,
      APP_ORIGIN: "https://example.org",
    })
  ).toBe("https://example.org");
});
