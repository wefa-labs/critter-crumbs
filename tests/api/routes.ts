import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { createApi } from "@critter-crumbs/api";

/**
 * Vercel builds one function per source file under api/, and the root vercel.json sends it the paths it may answer.
 * Every other /api path gets a 404 of Vercel's own, before the handler is asked (Technical Spec §10). These tests call
 * the handler directly, so that rule is kept here: a route added to the handler without its rewrite fails every test
 * that gets an answer from it.
 */
type Api = ReturnType<typeof createApi>;
const root = new URL("../../", import.meta.url);
export const functionFiles = readdirSync(fileURLToPath(new URL("api/", root)), {
  recursive: true,
  encoding: "utf8",
})
  .map((file) => file.split("\\").join("/"))
  .filter(
    (file) =>
      /\.[cm]?[jt]s$/.test(file) &&
      !file.endsWith(".d.ts") &&
      !file.split("/").some((segment) => /^[_.]/.test(segment))
  )
  .map((file) => `api/${file}`);

const { rewrites } = JSON.parse(readFileSync(new URL("vercel.json", root), "utf8")) as {
  rewrites: { source: string; destination: string }[];
};
/** The two forms the API rewrites use: `:name` takes any one segment, and `:name(a|b)` only the ones it lists. */
const matches = (source: string, path: string) =>
  new RegExp(
    `^${source.replace(/:\w+(\([\w|-]+\))?/g, (_, listed?: string) => listed ?? "[^/]+")}$`
  ).test(path);

export const rewriteFor = (path: string) =>
  rewrites.find(({ source, destination }) => destination === "/api" && matches(source, path))
    ?.source;

/**
 * The one answered path with no rewrite. Only the local rehearsal API can answer it: scripts/local-api.ts supplies
 * recordTransaction, and the runtime that api/index.ts exports (packages/api/src/runtime.ts) never does.
 */
const localOnly = new Set(["/api/dev/result-transaction"]);

/**
 * Notes each answer that Vercel could not have given and reports them when asked. It never throws while a request is
 * being answered: the test still gets the reply, and requests running beside it are left to finish.
 */
export function routeCheck() {
  const unserved = new Set<string>();
  return {
    through:
      (handle: Api): Api =>
      async (request) => {
        const reply = await handle(request),
          path = request.path.split("?")[0]!;
        if (reply.status < 300 && !rewriteFor(path) && !localOnly.has(path))
          unserved.add(`${request.method} ${path}`);
        return reply;
      },
    verify() {
      if (unserved.size)
        throw new Error(
          `Answered, but no rewrite in vercel.json sends the path to /api, so Vercel would answer ` +
            `with a 404 of its own: ${[...unserved].join(", ")}. Add the rewrite.`
        );
    },
  };
}
