import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFile } from "node:fs/promises";
import { loadPlan, applyPlan, pendingPlan, ledgerQuery } from "../../db/additive.js";
import { migrateDatabase } from "../../db/migrate.js";
import { createPGliteDatabase } from "../../db/pglite.js";

async function report(text: string) {
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY)
    await appendFile(process.env.GITHUB_STEP_SUMMARY, text + "\n");
}
async function dryRun() {
  const base = process.env.MIGRATION_BASE || "origin/main";
  if (base !== "origin/main" && !/^[0-9a-f]{40}$/.test(base)) throw Error("Invalid migration base");
  const git = (...args: string[]) => execFileSync("git", args);
  const directory = "db/migrations";
  const plan = await loadPlan(directory);
  const names = git("ls-tree", "--name-only", base + ":" + directory)
    .toString()
    .split("\n")
    .filter((n) => n.endsWith(".sql"));
  const rows = names.map((name, index) => {
    if (plan[index]?.name !== name) throw Error("Existing migrations changed");
    const checksum = createHash("sha256")
      .update(git("show", base + ":" + directory + "/" + name))
      .digest("hex");
    if (checksum !== plan[index]?.checksum) throw Error("Existing migrations changed");
    return { name, checksum };
  });
  const changes = pendingPlan(plan, rows);
  const db = await createPGliteDatabase();
  try {
    await migrateDatabase(db, directory, names.length);
    await applyPlan(db, plan, await db.query(ledgerQuery));
    if (pendingPlan(plan, await db.query(ledgerQuery)).length) throw Error("Incomplete dry run");
  } finally {
    await db.close();
  }
  await report(
    "### Migration dry run passed\n\nCompared with the base branch on disposable Postgres. Production was not contacted.\n\n" +
      (changes.length
        ? changes.map((x) => "- `" + x.name + "` · `" + x.sql + "`").join("\n")
        : "No new migrations.")
  );
}
dryRun().catch(async (error) => {
  await report(
    "### Migration dry run blocked\n\nCheck file order, immutable history, allowed SQL and the disposable database run. No production access."
  );
  console.error(error);
  process.exitCode = 1;
});
