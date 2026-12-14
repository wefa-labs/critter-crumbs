import { randomUUID } from "node:crypto";
import { createMockTimelock } from "@critter-crumbs/core";
import type { Feast } from "@critter-crumbs/shared";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { createPGliteDatabase } from "../../db/pglite.js";
import { isolatedTestDatabase } from "../../db/test-database.js";
import { encryptedScatter, testEas } from "./scatter-support.js";
import { apiHarness } from "./support.js";

let base: Awaited<ReturnType<typeof createPGliteDatabase>>;
beforeAll(async () => {
  base = await createPGliteDatabase();
  return () => base.close();
});
const disposals: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const dispose of disposals.splice(0)) await dispose();
});

async function fixture() {
  const db = await isolatedTestDatabase(base);
  const mock = createMockTimelock({ clock: (): number => h.clock(), secret: randomUUID() });
  const register = vi.fn(mock.register);
  let beforeCoverage: (() => Promise<void>) | undefined;
  async function intercept(text: string) {
    if (beforeCoverage && text.includes("from opening_coverage")) {
      const act = beforeCoverage;
      beforeCoverage = undefined;
      await act();
    }
  }
  const h = await apiHarness({
    eas: testEas,
    databaseFactory: async () => ({
      ...db,
      async query(text, values) {
        await intercept(text);
        return db.query(text, values);
      },
      async batch(queries, options) {
        for (const query of queries) await intercept(query.text);
        return db.batch(queries, options);
      },
    }),
    timelock: { ...mock, register },
  });
  const beforeNextCoverageRead = (act: () => Promise<void>) => {
    beforeCoverage = act;
  };
  disposals.push(h.close);
  const { owner, members, burrowId, feastId } = await h.createFeast();
  const open = (id = feastId, headers = owner.headers, body = {}) =>
    h.api({ method: "POST", path: `/api/feasts/${id}/open`, headers, body });
  const cover = (
    kind: "credit" | "unpaid" | "plan",
    {
      start,
      end,
      burrow = burrowId,
      id = randomUUID(),
    }: {
      start?: number;
      end?: number;
      burrow?: string;
      id?: string;
    } = {}
  ) =>
    db.query(
      "insert into opening_coverage (burrow_id,coverage_id,kind,starts_at,ends_at) values ($1,$2,$3,$4,$5)",
      [
        burrow,
        id,
        kind,
        start === undefined ? null : new Date(start),
        end === undefined ? null : new Date(end),
      ]
    );
  const draft = () => h.openFeastFixture(burrowId, owner.account.address, "draft");
  const cancel = (id: string) =>
    h.api({ method: "POST", path: `/api/feasts/${id}/cancel`, headers: owner.headers });
  const duringRegistration = (action: () => Promise<void>) =>
    register.mockImplementationOnce(async (...args) => {
      await action();
      return mock.register(...args);
    });
  return {
    ...h,
    beforeNextCoverageRead,
    owner,
    members,
    burrowId,
    feastId,
    open,
    cover,
    register,
    draft,
    cancel,
    duringRegistration,
  };
}

test("only the server can cover a draft, after creator and deadline checks and before registration", async () => {
  const h = await fixture();
  await h.cover("plan", { start: h.clock() - 100, end: h.clock() });
  const forged = { serverNow: h.clock() - 50, credits: 1, plan: true, free: true };
  expect((await h.open(h.feastId, h.owner.headers, forged)).status).toBe(403);
  h.advance(1000);
  expect((await h.open()).body.error).toBe("setup.open.late");
  expect(h.register).not.toHaveBeenCalled();
});

test("a plan wins at its start, then a credit covers one opening across retries and cancellation", async () => {
  const h = await fixture();
  await h.cover("credit");
  await h.cover("plan", { start: h.clock(), end: h.clock() + 1 });
  expect((await h.open()).body.phase).toBe("gathering");
  h.advance(1);
  const next = await h.draft();
  expect((await h.open(next)).body.phase).toBe("gathering");
  expect((await h.open(next)).status).toBe(200);
  expect((await h.cancel(next)).status).toBe(200);
  expect((await h.open(await h.draft())).status).toBe(403);
  expect(h.register).toHaveBeenCalledTimes(2);
});

test("registration failure releases the credit for a retry with the original prefix", async () => {
  const h = await fixture();
  await h.cover("credit");
  h.register.mockRejectedValueOnce(new Error("Registration unavailable"));
  expect((await h.open()).status).toBe(503);
  expect((await h.open()).status).toBe(200);
  expect(h.register.mock.calls[1]![2]).toBe(h.register.mock.calls[0]![2]);
});

test("cancelling a draft releases its hold before the old registration returns", async () => {
  const h = await fixture();
  await h.cover("credit");
  const next = await h.draft();
  const responses: number[] = [];
  h.duringRegistration(async () => {
    responses.push((await h.open(next)).status);
    responses.push((await h.cancel(h.feastId)).status);
    responses.push((await h.open(next)).status);
  });
  expect((await h.open()).status).toBe(400);
  expect(responses).toEqual([403, 200, 200]);
  expect((await h.open(await h.draft())).status).toBe(403);
});

test("a new draft can reclaim a stale hold at 60 seconds and fence out the old completion", async () => {
  const h = await fixture();
  await h.cover("credit");
  const slow = await h.api({
    method: "POST",
    path: `/api/burrows/${h.burrowId}/feasts`,
    headers: h.owner.headers,
    body: {
      title: "Slow registration",
      kind: "people",
      gatheringEndsAt: h.clock() + 90000,
      scatteringEndsAt: h.clock() + 120000,
      aggregatePublic: false,
      individualOpen: false,
    },
  });
  const responses: number[] = [];
  h.duringRegistration(async () => {
    h.advance(59999);
    const next = await h.draft();
    responses.push((await h.open(next)).status);
    h.advance(1);
    responses.push((await h.open(next)).status);
  });
  const first = await h.open(String(slow.body.id));
  expect(responses).toEqual([403, 200]);
  expect(first.status).toBe(400);
  expect((await h.open(String(slow.body.id))).status).toBe(403);
});

test("two concurrent drafts compete for one credit before registration", async () => {
  const h = await fixture();
  await h.cover("credit");
  const other = await h.draft();
  const results = await Promise.all([h.open(), h.open(other)]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 403]);
  expect(h.register).toHaveBeenCalledTimes(1);
  await h.cover("credit");
  expect((await h.open(results[0].status === 200 ? other : h.feastId)).status).toBe(200);
  expect((await h.open(await h.draft())).status).toBe(403);
});

test("a shared plan covers only explicitly linked burrows and grants no membership or creator rights", async () => {
  const h = await fixture();
  const other = await h.connect(4);
  const second = await h.api({
    method: "POST",
    path: "/api/burrows",
    headers: other.headers,
    body: { name: "Pine" },
  });
  const secondId = String(second.body.id);
  const secondDraft = await h.openFeastFixture(secondId, other.account.address, "draft");
  const plan = { id: randomUUID(), start: h.clock(), end: h.clock() + 100 };
  await h.cover("plan", plan);
  await h.cover("unpaid", { burrow: secondId });
  expect((await h.open(secondDraft, other.headers)).status).toBe(403);
  await h.cover("plan", { ...plan, burrow: secondId });
  const prematureRead = vi.fn(async () => {});
  h.beforeNextCoverageRead(prematureRead);
  expect((await h.open(secondDraft, h.owner.headers)).body.error).toBe("burrow.unknown.title");
  expect((await h.open(h.feastId, h.members[0]!.headers)).status).toBe(403);
  expect(h.register).not.toHaveBeenCalled();
  expect(prematureRead).not.toHaveBeenCalled();
  const first = await h.open();
  expect(first.status).toBe(200);
  expect(JSON.stringify(first.body)).not.toContain(plan.id);
  expect((await h.open(secondDraft, other.headers)).status).toBe(200);
  h.advance(100);
  const credit = randomUUID();
  await h.cover("credit", { id: credit });
  await expect(h.cover("credit", { burrow: secondId, id: credit })).rejects.toMatchObject({
    code: "23505",
  });
  const another = await h.openFeastFixture(secondId, other.account.address, "draft");
  expect((await h.open(another, other.headers)).status).toBe(403);
  expect((await h.open(await h.draft())).status).toBe(200);
});

test("plan expiry during registration leaves retries, scattering and close available", async () => {
  const h = await fixture();
  await h.cover("plan", { start: h.clock(), end: h.clock() + 50 });
  h.duringRegistration(async () => h.advance(50));
  expect((await h.open()).status).toBe(200);
  expect((await h.open(await h.draft())).status).toBe(403);
  const unexpectedRead = vi.fn(async () => {});
  h.beforeNextCoverageRead(unexpectedRead);
  const path = `/api/feasts/${h.feastId}`,
    headers = h.owner.headers;
  h.advance(950);
  const feast = (await h.api({ method: "GET", path, headers })).body as unknown as Feast;
  expect(feast.participants).toHaveLength(3);
  const body = await encryptedScatter(feast, h.owner.account, h.clock());
  const scatter = { method: "POST", path: `${path}/ballots`, headers, body };
  expect((await h.api(scatter)).body.seq).toBe("1");
  expect((await h.api(scatter)).body.seq).toBe("2");
  h.advance(1000);
  expect((await h.api(scatter)).body.error).toBe("scatter.closed");
  expect((await h.open()).body.phase).toBe("feast");
  expect(
    (await h.api({ method: "GET", path: scatter.path, headers })).body.closeRecord
  ).toMatchObject({ counted: [{ seq: "2" }] });
  expect((await h.api({ method: "GET", path: `${path}/key`, headers })).status).toBe(200);
  expect(unexpectedRead).not.toHaveBeenCalled();
  expect(h.register).toHaveBeenCalledTimes(1);
});

test("without coverage a burrow opens freely, and later unpaid coverage only blocks new openings", async () => {
  const h = await fixture();
  expect((await h.open()).status).toBe(200);
  await h.cover("unpaid");
  expect((await h.open()).status).toBe(200);
  expect((await h.open(await h.draft())).status).toBe(403);
  expect(h.register).toHaveBeenCalledTimes(1);
});

test("first enrollment between snapshot and reservation retries with the new plan and fresh time", async () => {
  const h = await fixture();
  const initial = h.clock();
  h.beforeNextCoverageRead(async () => {
    h.advance(1);
    await h.cover("plan", { start: h.clock(), end: h.clock() + 100 });
  });
  expect((await h.open()).body.openedAt).toBe(initial + 1);
  expect(h.register).toHaveBeenCalledTimes(1);
});
