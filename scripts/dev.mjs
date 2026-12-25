import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

const local = process.argv.includes("--local");
const env = {
  ...process.env,
  SHUTTER_MODE: process.env.SHUTTER_MODE ?? "mock",
  VERCEL_TELEMETRY_DISABLED: "1",
  ...(local ? { DEV_ENDPOINTS_ENABLED: process.env.DEV_ENDPOINTS_ENABLED ?? "1" } : {}),
};
const commands = [
  ["tsc", ["-b", "--watch", "--preserveWatchOutput"]],
  local
    ? ["node", ["scripts/vite-local.mjs"]]
    : ["vite", ["--config", "packages/app/vite.config.ts"]],
];
if (local)
  commands.push(
    ["tsc", ["-p", "tsconfig.server.json", "--watch", "--preserveWatchOutput"]],
    // node --watch also watches the env file it is given and stops when that file is missing, as
    // it is in a clean checkout, so the flag goes only when there is an env file to read.
    [
      "node",
      [
        ...(existsSync(".env") ? ["--env-file-if-exists=.env"] : []),
        // Under --watch a crashed API leaves a live watcher behind, so the browser suites (tests/stack.ts) turn it off.
        ...(process.env.LOCAL_API_WATCH === "0" ? [] : ["--watch"]),
        ".scratch/server/scripts/local-api.js",
      ],
    ]
  );
else if (!process.argv.includes("--app-only"))
  commands.push(["vercel", ["dev", "--listen", "3000"]]);
const children = commands.map(([command, args]) => spawn(command, args, { stdio: "inherit", env }));
let stopping = false;
const stop = () => {
  stopping = true;
  for (const child of children) child.kill();
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
for (const [index, child] of children.entries()) {
  child.on("error", (error) => {
    console.error(error.message);
    process.exitCode = 1;
    stop();
  });
  child.on("exit", (code, signal) => {
    if (stopping) return;
    // Said here because a process killed from outside, by the out-of-memory killer for one, says nothing itself.
    console.error(`${commands[index].flat().join(" ")} stopped: ${signal ?? `exit code ${code}`}`);
    process.exitCode = code ?? 1;
    stop();
  });
}
