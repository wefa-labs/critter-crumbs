import { test, expect } from "vitest";
import { createPGliteDatabase } from "../../db/pglite.js";

import {
  baseline,
  loadPlan,
  compileAddition,
  pendingPlan,
  applyPlan,
  verifyRecovery,
  writeConnection,
} from "../../db/additive.js";
const history = (await loadPlan("db/migrations")).slice(0, baseline);
const applied = history.map(({ name }) => ({ name }));
const addition = (sql: string, num = 11) => compileAddition("00" + num + "_test.sql", sql);
const extra = addition(
  "ALTER TABLE burrows ADD COLUMN color text CHECK (color IN ('blue','red'));"
);
const plan = [...history, extra];
test("only a contiguous applied prefix with matching checksums is accepted", () => {
  expect(pendingPlan(plan, applied)).toEqual([extra]);
  expect(pendingPlan(plan, [...applied, { name: extra.name, checksum: extra.checksum }])).toEqual(
    []
  );
  for (const rows of [
    applied.slice(1),
    applied.slice(0, 9),
    [...applied, { name: extra.name, checksum: "changed" }],
    [...applied, { name: "other.sql" }],
  ])
    expect(() => pendingPlan(plan, rows)).toThrow();
});
test.each([
  "drop table burrows",
  "delete from profiles",
  "alter table burrows add column x text default 'a'",
  "alter table burrows add column x text not null",
  "alter table burrows add column x text; drop table burrows",
  "alter table burrows add column x text -- comment",
  "alter table schema_migrations add column x text",
  "create table y (id uuid, x text generated always as (f()) stored)",
  "create index idx on profiles(address)",
  "alter table burrows add column x text check (other in ('a'))",
])("rejects %s", (sql) => expect(() => addition(sql)).toThrow());
test("accepts plain tables and nullable columns", () => {
  expect(addition("create table gardens (id uuid primary key, label text);").sql).toContain(
    "gardens"
  );
  expect(addition("alter table burrows add column note text;").sql).toContain("note");
});
const writer =
  "postgresql://cc_migrator:fixture@ep-safe-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require";
const app = writer.replace("cc_migrator", "app");
test("a separate role on the same database is mandatory", () => {
  expect(writeConnection(app, writer)).toBe(writer);
  for (const bad of [
    "",
    app,
    writer.replace("safe", "other"),
    writer.replace("neondb", "other"),
    writer + "&options=anything",
    writer.replace("require", "disable"),
  ])
    expect(() => writeConnection(app, bad)).toThrow();
});
test("recovery checks verify retention, branch and historical schema before changes", async () => {
  const paths: string[] = [];
  const check = (retention: number, branch: string, sql: string) =>
    verifyRecovery(writer, "fixture", "0/ABCD", async (input) => {
      const url = new URL(String(input));
      paths.push(url.pathname + url.search);
      return Response.json({
        project: { history_retention_seconds: retention },
        endpoint: { id: "ep-safe", branch_id: branch },
        sql,
      });
    });
  await check(86400, "br-holy-block-aw8utul7", "CREATE TABLE public.schema_migrations");
  expect(paths.at(-1)).toContain("lsn=0%2FABCD");
  await expect(check(0, "br-holy-block-aw8utul7", "ok")).rejects.toThrow();
  await expect(check(86400, "br-wrong", "ok")).rejects.toThrow();
  await expect(check(86400, "br-holy-block-aw8utul7", "")).rejects.toThrow();
});
test("a failed batch, active feast and competing stale plans cannot partially migrate", async () => {
  const db = await createPGliteDatabase();
  try {
    await db.query("create table schema_migrations(name text primary key)");
    await db.batch(
      history.map((f) => ({ text: "insert into schema_migrations values ($1)", values: [f.name] }))
    );
    await db.query("create table burrows (id integer primary key)");
    await db.query("insert into burrows values (7)");
    await db.query(
      `create table feasts(
        status text, scattering_ends_at timestamptz, closed_at timestamptz,
        shutter_decryption_key bytea, shutter_registration_started_at timestamptz, shutter_registration_state jsonb
      )`
    );
    await db.query("insert into feasts(status) values ('open')");
    await expect(applyPlan(db, plan, applied)).rejects.toThrow(/active feast/i);
    await db.query("update feasts set status='draft',shutter_registration_state='{}'");
    await expect(applyPlan(db, plan, applied)).rejects.toThrow(/active feast/i);
    await db.query("update feasts set status='cancelled'");
    await expect(
      applyPlan(db, [...plan, addition("alter table burrows add column color text", 12)], applied)
    ).rejects.toThrow();
    expect(await db.query("select * from burrows")).toEqual([{ id: 7 }]);
    expect(await db.query("select name from schema_migrations")).toHaveLength(10);
    const results = await Promise.allSettled([
      applyPlan(db, plan, applied),
      applyPlan(db, plan, applied),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.query("select * from burrows")).toEqual([{ id: 7, color: null }]);
    expect(
      pendingPlan(plan, await db.query("select name, checksum from schema_migrations"))
    ).toEqual([]);
    await expect(db.query("update burrows set color='bad'")).rejects.toThrow();
  } finally {
    await db.close();
  }
}, 30000);

test("a lock timeout ends the deployment attempt without retries or a separate ledger write", async () => {
  let calls = 0;
  const busy = {
    async batch(queries: { text: string }[]) {
      calls++;
      expect(queries[0]?.text).toContain("lock_timeout");
      expect(queries[1]?.text).toContain("statement_timeout");
      expect(queries.filter((q) => q.text.includes("nowait"))).toHaveLength(2);
      throw Object.assign(new Error("lock timeout"), { code: "55P03" });
    },
  };
  await expect(applyPlan(busy, plan, applied)).rejects.toMatchObject({ code: "55P03" });
  expect(calls).toBe(1);
});
