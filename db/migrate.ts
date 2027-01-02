import { readdir, readFile } from "node:fs/promises";
import { baseline, compileAddition } from "./additive.js";
import type { Database } from "@critter-crumbs/api";
/** Migrations contain ordinary SQL statements, not procedural function bodies. */
export async function migrateDatabase(
  db: Database,
  directory: string,
  limit?: number
): Promise<void> {
  await db.batch([
    { text: "create table if not exists schema_migrations (name text primary key)" },
  ]);
  const applied = await db.query("select name from schema_migrations");
  for (const name of (await readdir(directory))
    .filter((name) => /^\d+_.+\.sql$/.test(name))
    .sort()
    .slice(0, limit)) {
    if (applied.some((row) => row.name === name)) continue;
    const source = await readFile(`${directory}/${name}`, "utf8");
    if (Number(name.split("_")[0]) > baseline) {
      // Local and isolated fixtures follow their own search path.
      const addition = compileAddition(name, source);
      await db.batch([
        { text: "alter table schema_migrations add column if not exists checksum text" },
        { text: addition.sql.replace('public."', '"') },
        {
          text: "insert into schema_migrations(name,checksum) values ($1,$2)",
          values: [name, addition.checksum],
        },
      ]);
      continue;
    }
    const statements = source
      .replace(/--[^\n]*/g, "")
      .split(";")
      .map((text) => text.trim())
      .filter(Boolean);
    await db.batch([
      ...statements.map((text) => ({ text })),
      { text: "insert into schema_migrations (name) values ($1)", values: [name] },
    ]);
  }
}
