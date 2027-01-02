import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Database, Row } from "@critter-crumbs/api";

const digest = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
export const baseline = 10;
// The live ledger predates checksums. Pin its exact file names and contents without rewriting it.
const original = "cec77f5802fc6827c153c2a5b461e0f24c3f194aa8d288ddd0eb1314e1874830";
const filename = /^[0-9]{4}_[a-z][a-z0-9_]*\.sql$/;
const identifier = "[a-z][a-z0-9_]{0,62}";
const type = "(?:text|boolean|integer|bigint|uuid|date|timestamptz|jsonb)";
const field = new RegExp("^(" + identifier + ") (" + type + ")( primary key)?$");
const create = new RegExp("^create table (" + identifier + ") *\\(([^()]+)\\)$");
const add = new RegExp(
  "^alter table (" +
    identifier +
    ") add column (" +
    identifier +
    ") (" +
    type +
    ")(?: check *\\((" +
    identifier +
    ") in *\\(('[-a-z0-9_]+'(?: *, *'[-a-z0-9_]+')*)\\) *\\))?$"
);
function table(name: string) {
  if (name === "schema_migrations" || name.startsWith("pg_"))
    throw Error("Reserved migration target");
  return 'public."' + name + '"';
}
export function compileAddition(name: string, source: string) {
  if (!filename.test(name) || source.length > 8192 || /[^\x20-\x7e\n\r\t]/.test(source))
    throw Error("Invalid migration input");
  // Compile a narrow grammar back to SQL. Never execute the source text in production.
  const text = source
    .trim()
    .replace(/;$/, "")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/'[^']*'|[A-Z]+/g, (word) => (word.startsWith("'") ? word : word.toLowerCase()));
  const checksum = digest(source);
  const column = add.exec(text);
  if (column && (!column[4] || (column[4] === column[2] && column[3] === "text"))) {
    const key = '"' + column[2] + '"';
    const check = column[5] ? " CHECK (" + key + " IN (" + column[5] + "))" : "";
    return {
      name,
      checksum,
      sql: "ALTER TABLE " + table(column[1]!) + " ADD COLUMN " + key + " " + column[3] + check,
    };
  }
  const match = create.exec(text);
  if (match) {
    const columns = match[2]!.split(",").map((item) => {
      const part = field.exec(item.trim());
      if (!part) throw Error("Unsupported table column in " + name);
      return '"' + part[1] + '" ' + part[2] + (part[3] ?? "");
    });
    return {
      name,
      checksum,
      createdTable: table(match[1]!),
      sql: "CREATE TABLE " + table(match[1]!) + " (" + columns.join(", ") + ")",
    };
  }
  throw Error("Manual review required for " + name);
}
type Entry = { name: string; checksum: string; sql?: string; createdTable?: string };
export async function loadPlan(directory: string): Promise<Entry[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const plan: Entry[] = [];
  for (const file of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const name = file.name;
    if (name === ".gitkeep") continue;
    if (!file.isFile() || !filename.test(name) || Number(name.slice(0, 4)) !== plan.length + 1)
      throw Error("Invalid migration sequence or file");
    const bytes = await readFile(join(directory, name));
    plan.push(
      plan.length < baseline
        ? { name, checksum: digest(bytes) }
        : compileAddition(name, bytes.toString())
    );
  }
  if (
    digest(
      plan
        .slice(0, baseline)
        .map((f) => f.name + ":" + f.checksum)
        .join("\n")
    ) !== original
  )
    throw Error("Historical migration files changed");
  return plan;
}
export function pendingPlan(plan: Entry[], rows: Row[]) {
  const applied = [...rows].sort((a, b) => (String(a.name) < String(b.name) ? -1 : 1));
  if (
    applied.length < baseline ||
    applied.some(
      (r, i) => plan[i]?.name !== r.name || (i >= baseline && plan[i]?.checksum !== r.checksum)
    )
  )
    throw Error("Migration history mismatch");
  return plan.slice(applied.length);
}
export const ledgerQuery =
  "select name, to_jsonb(m)->>'checksum' as checksum from public.schema_migrations m order by name";

export function writeConnection(app: string, writer: string) {
  const runtime = new URL(app),
    db = new URL(writer);
  if (
    !["postgres:", "postgresql:"].includes(db.protocol) ||
    db.host !== runtime.host ||
    db.pathname !== runtime.pathname ||
    !/^\/\w+$/.test(db.pathname) ||
    !runtime.username ||
    db.username !== "cc_migrator" ||
    decodeURIComponent(runtime.username) === db.username ||
    !db.password ||
    !/^ep-[a-z0-9-]+(?:\.[a-z0-9-]+)+\.neon\.tech$/.test(db.hostname) ||
    !["?sslmode=require", "?sslmode=require&channel_binding=require"].includes(db.search) ||
    db.hash
  )
    throw Error("Invalid migration connection");
  return writer;
}

// Match the endpoint to the production branch and confirm Neon can read a pre-change LSN.
export async function verifyRecovery(
  writer: string,
  key: string,
  lsn: string,
  request: typeof fetch = fetch
) {
  if (!key || !/^[A-F0-9]+\/[A-F0-9]+$/.test(lsn)) throw Error("Missing recovery settings");
  const url = new URL(writer);
  const endpoint = url.hostname.split(".")[0]!.replace(/-pooler$/, "");
  const branch = "br-holy-block-aw8utul7";
  const get = async (path: string) => {
    const r = await request("https://console.neon.tech/api/v2/projects/odd-truth-21748646" + path, {
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: { Authorization: "Bearer " + key },
    });
    if (!r.ok) throw Error("Neon recovery check failed");
    return r.json();
  };
  const { project } = await get("");
  if (
    !Number.isInteger(project.history_retention_seconds) ||
    project.history_retention_seconds < 86400
  )
    throw Error("Insufficient recovery history");
  const result = await get("/endpoints/" + endpoint);
  if (result.endpoint.id !== endpoint || result.endpoint.branch_id !== branch)
    throw Error("Wrong recovery branch");
  const args = new URLSearchParams({ db_name: url.pathname.slice(1), lsn, format: "sql" });
  const { sql } = await get("/branches/" + branch + "/schema?" + args);
  if (typeof sql !== "string" || !sql.includes("schema_migrations"))
    throw Error("No schema at recovery point");
  console.log("Verified pre-migration recovery point", branch, lsn);
}

// One Neon HTTP transaction. The table locks also fence manual migrations and new
// registrations. Recheck the ledger after acquiring them to reject stale builds.
export async function applyPlan(
  db: Pick<Database, "batch">,
  plan: Entry[],
  rows: Row[],
  appRole?: string
) {
  const pending = pendingPlan(plan, rows);
  if (!pending.length) return;
  const guard = (count: number) => ({
    text: `do $$ begin
 if (select count(*) from public.schema_migrations) <> ${count} or exists(
 select 1 from public.schema_migrations m where (m.name,coalesce(to_jsonb(m)->>'checksum','')) not in
 (${plan
   .slice(0, count)
   .map((f, i) => "('" + f.name + "','" + (i < baseline ? "" : f.checksum) + "')")
   .join(",")})
 ) then raise exception 'Migration history changed'; end if;
 end $$`,
  });
  await db.batch([
    { text: "set local lock_timeout='3s'" },
    { text: "set local statement_timeout='15s'" },
    { text: "set local search_path=pg_catalog" },
    { text: "lock table public.schema_migrations in exclusive mode nowait" },
    guard(rows.length),
    { text: "lock table public.feasts in share mode nowait" },
    {
      text: `do $$ begin
 if exists(select 1 from public.feasts where
   (status='open' and (scattering_ends_at>clock_timestamp() or closed_at is null or shutter_decryption_key is null))
   or (status='draft' and (shutter_registration_started_at is not null or shutter_registration_state is not null)))
 then raise exception 'Active feast'; end if;
 end $$`,
    },
    ...(rows.length === baseline
      ? [{ text: "alter table public.schema_migrations add column if not exists checksum text" }]
      : []),
    ...pending.flatMap((f) => {
      if (!f.sql) throw Error("Missing migration");
      return [
        { text: f.sql },
        // Fail inside the transaction if default grants would strand a new table.
        ...(appRole && f.createdTable
          ? [
              {
                text: `select 1 / case when bool_and(has_table_privilege($1::name, $2::text, privilege))
                then 1 else 0 end from unnest(array['SELECT','INSERT','UPDATE','DELETE']) as p(privilege)`,
                values: [appRole, f.createdTable],
              },
            ]
          : []),
        {
          text: "insert into public.schema_migrations(name,checksum) values ($1,$2)",
          values: [f.name, f.checksum],
        },
      ];
    }),
    guard(plan.length),
  ]);
}
