# Deployment

## Automatic production releases

Merging a reviewed PR into `main` starts Vercel’s production build. Treat every merge as a release. GitHub requires the `check` and `e2e` jobs from GitHub Actions and an up-to-date branch, including for admins. Schedule changes outside active feasts.

Keep the Git integration connected to `wefa-labs/critter-crumbs` with production branch `main` and Vercel system variables enabled. Git builds check the provider, repository ID, branch and commit SHA. Set `MAINNET_NEON_HOST` only in Production to the independently verified pooled hostname of the production Neon endpoint. Never put a connection string there. Keep the wrapper’s `CC_*` inputs out of project settings.

The production browser policy on `crittercrumbs.app` permits mainnet Shutter and the public Base RPC at `https://mainnet.base.org`. Other hosts use the testnet policy by default. The manual wrapper configures both rules for the selected network, including protected rehearsal builds.

## Automatic additive migrations

The required GitHub Actions **check** job runs `bun run migrations:plan` on pull requests. Read the job summary for the proposed SQL relative to the exact base commit. The command uses disposable PGlite and never contacts production. Locally, fetch `origin/main` first. The report predicts the PR’s changes. Production separately checks its live ledger, so a failed deployment can leave earlier files pending.

Append one numbered file per operation in `db/migrations`, starting at `0011`. Use four digits, an underscore and a lowercase descriptive name. Never edit an existing migration. The original ten files have a pinned combined SHA-256 digest. The first automatic addition also adds a nullable checksum column to the ledger. Each subsequent file, including the first addition, records a SHA-256 checksum in the same transaction.

Allowed examples, one statement per file:

```sql
CREATE TABLE gardens (id uuid PRIMARY KEY, label text);
```

```sql
ALTER TABLE gardens ADD COLUMN season text CHECK (season IN ('spring','summer'));
```

Use simple identifiers and built-in text, boolean, integer, bigint, uuid, date, timestamptz or jsonb types. Only a new table can declare a column primary key. Existing tables only accept nullable columns without defaults. The optional text check can reference only that new column. A check can scan existing rows. The planner rejects comments, multiple statements, arbitrary expressions, indexes, backfills and destructive SQL. Stop for a separately reviewed migration strategy if a change falls outside this grammar. Check the old and new app against the expanded schema before merging.

### One-time production setup

A deploy with no pending changes never opens a writer or calls Neon’s management API. A pending change stops before writing unless all checks pass.

1. In the production Neon project, confirm the production branch, pooled endpoint, database and application role. Enable at least 24 hours of history. Rehearse recovery into a separate branch using synthetic data. The recovery check pins the current project and branch IDs in `db/additive.ts`. A move requires review.
2. Create a dedicated login named `cc_migrator` with an independent password. Give it database connect and public schema usage/create, ledger ownership or equivalent owner membership, and ownership rights only on tables it must alter. It needs read access to the feast guard columns and permission for a SHARE lock on feasts. Configure the migrator’s default privileges in public so the application role gets SELECT, INSERT, UPDATE and DELETE on newly created tables. Do not give the runtime role membership in the migrator role. Review existing ownership separately. No superuser or role administration rights are needed.
3. In Vercel, add **Sensitive** variables scoped only to **Production**. Set `PRODUCTION_MIGRATION_URL` to the migrator connection on the exact runtime pooled host and database. Require `?sslmode=require` with optional `&channel_binding=require`. Set `NEON_RECOVERY_API_KEY` to a dedicated, narrowly scoped Neon token with read access to project history settings, the endpoint and historical branch schema. Never paste secrets into chat, logs, Git, CLI arguments, Preview or client variables. Vercel production variables are accessible to trusted server code too. Restrict project access and rotate both credentials when access changes.
4. Keep production writes disabled by leaving either setting absent until ready. Verify setup on an isolated equivalent database before relying on it. Preview builds and the manual wrapper cannot run automatic migrations.

### Failure and recovery

Only the validated Git production build runs the writer. Shutter and Base must pass first. The build checks the Neon history window and reads the historical schema at the current WAL position. It logs the branch and LSN for recovery. This point expires with the history window and is not a permanent backup.

The migration batch takes nonwaiting locks on the ledger and feast table, rechecks history and blocks active feasts, pending registrations and unreleased keys. Other lock waits are limited to three seconds and each SQL statement to fifteen seconds. The database commits the whole pending batch or none of it. The application connection then verifies the ledger. A blocked build requires a fresh deployment once the cause is resolved. Never seed production.

If a later build step fails, leave compatible additions in place. If data repair is needed, pause new activity, restore to a separate branch at the recorded LSN and reconcile later writes before any cutover. Never automatically rewind the live database. Keep the production session secret and Shutter configuration intact.

## Production origin

Use `https://crittercrumbs.app` with no trailing slash for Production `APP_ORIGIN`, the local release wrapper and the Reown allowlist. Vercel redirects `www.crittercrumbs.app` to the apex. Check that the final address matches before testing sign-in. A mismatch can cause the API to reject writes with HTTP 403. Keep the protected Preview on its own exact HTTPS origin.

For a mainnet update, follow [automatic additive migrations](#automatic-additive-migrations), [the mainnet checks](#build-and-check-each-mainnet-target) and [production recovery instructions](#production-and-recovery). Keep the existing database and session secret. Never seed production.

## Production on testnet

**Historical configuration only.** The following commands and deployment record describe the former Chiado and Base Sepolia beta. Do not use them to update mainnet.

The public beta used Shutter on Chiado and EAS on Base Sepolia. It first deployed on 11 October 2026 from `main` at `c86d8b1`. The [deployment record](#deployment-record) lists testnet releases. The Vercel project is `critter-crumbs` in the Greenpill Dev Guild team (Pro), with functions in `iad1`, next to Neon in AWS `us-east-1`.

| Variable (Production) | Value |
|---|---|
| `APP_ORIGIN` | `https://www.crittercrumbs.app`. Writes from any other origin, `critter-crumbs.vercel.app` included, fail the origin check. |
| `SESSION_SECRET` | Random, stored as a Vercel secret and never printed |
| `DATABASE_URL` | Neon, through the Vercel integration. It is shared by Production and Preview for the testnet period. |
| `DEV_ENDPOINTS_ENABLED` | `0` |
| `SHUTTER_MODE`, `SHUTTER_API_BASE`, `SHUTTER_RPC_URL`, `SHUTTER_REGISTRY_ADDRESS`, `SHUTTER_KEY_BROADCAST_ADDRESS`, `SHUTTER_REGISTRANT_ADDRESS` | The Chiado values in §3. No API key. |
| `EAS_CHAIN_ID`, `EAS_ADDRESS` | `84532`, `0x4200000000000000000000000000000000000021` |
| `EAS_BALLOT_SCHEMA_UID` | `0xb8e0cf5878dabf520b1e519ec026c9cc609c6feb255829ada0b6525f9b6ca236` |
| `EAS_RESULT_SCHEMA_UID` | `0xdff4a02942abf463bbde39bbbab88a243027411763cd63d34ccfc59864614c8f` |
| `BASE_RPC_URL`, `VITE_BASE_RPC_URL` | `https://sepolia.base.org` |
| `MAINNET_RPC_URL` | `https://ethereum-rpc.publicnode.com`, a free public RPC for ENS names. It sees the addresses it is asked about. |

The former `--production --testnet` mode is retired. Use an isolated Preview for testnet work.

The first deployment showed two things about the command. The upload can stop part-way with `fetch failed`. Nothing is published when it does, and running the same command again sends only the files that are missing. And the build log shows `vercel-build` running again for each of the 22 function entrypoints, after the one run for the page, so a deployment takes about four minutes to build.

That deployment was then checked from outside, signed out:

- the page starts under its policy in Chromium and WebKit, with no breach and no request to another origin, and the policy names the real Shutter and Base origins;
- all 22 route files answer as functions, `POST /api/burrows/:id/removals` among them;
- a sign-in nonce is issued, so the functions reach the database, where all eight migrations are applied;
- the development routes answer 404, and a write from another origin is refused.

Nothing that needs an account was checked. The solo smoke feast in the run sheet is the first signed-in use, and the first time Shutter's keypers are asked to release a key for a feast.

### Deployment record

Vercel keeps no commit for a deployment made from the command line, so each production deployment is recorded here. For the current production deployment and rollback target, check the active domain in Vercel.

| Live from (PDT) | `main` | Deployment | What changed |
|---|---|---|---|
| 11 October, 18:38 | `c86d8b1` | `dpl_Eug5pKjnjHNUiQBsMJP19vGWqVeK` | The first deployment, checked as above. |
| 12 October, 17:48 | Not recorded | `dpl_5A3gRP65NuLCcH1GDkeztwkpgkBR` | Made from the command line 49 seconds after #55 merged, so probably `b908f4a`. |
| 17 October, 22:52 | `a8277cb` | `dpl_D2ngWuHJik5XGGLmiqVphqD8NnG7` | #56 with #57 and #59: the Garden Spirits groundwork, the demo-path fixes and the visual polish. Migration 0009 was applied first, as its [release order](../reviews/versioned-identity-2026-10-16.md#release-order-and-remaining-integration) requires. |
| 18 October, 01:00 | `cce4c2c` | `dpl_9fGNtBK3KyMAhC9Y59LFj34YXgEG` | #60: a feast or burrow link that leads nowhere now says so. No migration. |
| 25 October, 13:32 | `0083c20` | `dpl_AhZWJr63UoiccQ8SNMbFSgRqDXHm` | #64: the October dependency updates (viem 2.57.7, Fiber 9.8.2, React 19.3.1, Vite 7.3.7, PGlite 0.5.10, ESLint 10.13.0, Playwright 1.64.1, Vitest 5.0.5), six audit advisories cleared, dependabot ignore rules for the held-back majors. No migration (9 of 9 applied); nothing was in flight. The live shell is `index-BUeQo5ia.js`. |
| 9 November, 02:47 PST | `2be6c62` | `dpl_D7HtxEDVKHcKHGiAoJ4vhUhQMo7i` | #66 to #82. Garden Spirits as every build's critters (#70), the five first steps (#71), MIT licensing (#68), and both waves of the November UI audit: one way out of every dialog (#73); the screen frame, the first meeting and the profile (#74); the heap clear of a Garden Spirit's tail (#75); home, the burrow, start a feast, the feast before scattering, and feel and notices (#82, with #78 to #81). No migration (9 of 9 applied), nothing in flight. verify-deploy and production-page passed in Chromium and WebKit, and the runtime log showed no errors. |
| 9 November, 18:23 PST | `127307d` | `dpl_HPhmLx1tqbCLdEKR3vejEcD5EjRZ` | #84, the first-steps review's build steps 4 to 7. It adds the page behind "Why nobody can peek" at `/how-it-works/why`, linked from the private and result steps, both waiting sheets and the results, and the fingerprint's sentence. It also adds the steps' sheet foot and, from 1280 px, a wider desktop panel a size up (28/20), and How it works on home with no burrows. No migration (9 of 9 applied); nothing was in flight. It was checked as before: verify-deploy all ok, production-page ok in Chromium and WebKit, and 45 runtime-log entries, all info. It was also walked signed out in the browser pane, phone and desktop, light and dark. The live shell is `index-DwUJO9xJ.js`. |

Before migration 0009 the database held no feasts and no targets, only two profiles, so there were no writes to drain. Afterwards all nine migrations were applied, and both profiles were still on version 1 with their critters locked. Its columns have defaults, so the API that was live before it still runs on the migrated schema. Until the 9 November deployment, production drew version 1 critters, and Garden Spirits stayed behind a review switch that production builds did not turn on. Since then it draws Garden Spirits by default, and version 1 only at `?critters=1` (ADR 0006).

The 17, 18 and 25 October deployments were checked from outside, signed out, as the first one was:
- all 22 route files answer, and a nonce is issued;
- the development routes are closed;
- the page starts in Chromium and WebKit with no breach of its policy;
- Vercel reported no runtime errors.

Nothing signed in was part of these checks. The solo smoke feast in the [run sheet](rehearsal.md#1-the-day-before-a-solo-smoke-feast) then ran on production on 29 October 2026, on the 25 October deployment: its feast's [registration on Chiado](https://gnosis-chiado.blockscout.com/tx/0xe7cc1334a573592fbbc456ee602c0d2faf42d351b8b273d44c39ab9758536232) succeeded at 15:43 PDT, sent by Shutter's Chiado registrant to the registry in §3. Its timings and result fingerprint were not recorded here.

The upload sends every tracked file, documents included. On 17 October it was 88.2 MB and stopped at 66.1 MB with `fetch failed`; the same command then sent the missing 6.9 MB. On 18 October Vercel already held everything else, so it sent 134.8 KB and went through the first time.

During the testnet period Vercel pointed at the former repository. The [current production integration](#automatic-production-releases) tracks `wefa-labs/critter-crumbs`.

### What the Shutter team told us, and what the adapter does

These are Yousra's notes from 8 October.

- **A 200 from `register_identity` means submitted, not included.** The adapter opens a feast only once it reads the registration from the registry at a finalized Chiado block. For the first few minutes, "Open the feast" answers with `err.storeUnreachable`, with a 60-second guard between tries. The creator presses it again (E13).
- **A 500, or no inclusion after 30 seconds.** Shutter's advice is to treat the registration as lost and retry with a fresh identity prefix. The adapter never registers twice on its own, so a lost registration means cancelling the draft and setting the feast up again. Retrying with a fresh prefix is a possible follow-up.
- **A 404 between the decryption timestamp and the key release** is treated as "not yet". The waiting screen keeps polling.
- **Key timing.** The key comes with the first block at or after the scattering deadline. Chiado runs on one node and has had outages of a few hours. A late key delays the feast but loses nothing.

## Moving production to mainnet

As of December 12, 2026, the first live allocation has yet to happen. The target for production access is Thursday, December 17. The group will set the feast date separately. Stop if any gate below fails.

### Rehearse on mainnet in Preview

1. Use the reviewed commit on `codex/mainnet-rehearsal`. Protect the branch and restrict the Preview to the intended participants. Only trusted code can build with its Secrets. Set Vercel to expose system environment variables, including `VERCEL_ENV` and `VERCEL_GIT_COMMIT_REF`. Use a stable HTTPS branch domain. Match its origin exactly in `APP_ORIGIN` and the Reown allowlist.
2. Create a fresh, empty Neon database. Never clone real rows or use the shared testnet connection. In an isolated migration process, supply only that new connection as `DATABASE_URL` through a secure injector, verify its endpoint and run `bun run migrate` once, serially. Check the ledger against `db/migrations` and confirm there are no feasts. Do not use the shared Vercel environment to migrate or seed.
3. Scope `REHEARSAL_DATABASE_URL` to that pooled connection and `REHEARSAL_SESSION_SECRET` to a fresh random value of at least 32 characters. Afo enters `SHUTTER_API_KEY` directly in Vercel. Store all three as Secrets on **Preview for this branch only**. Never copy secrets into CLI arguments, logs, public variables or chat. Mainnet rejects the generic testnet session value, a matching testnet endpoint and credentials for the opposite mainnet target. Remove the shared integration from the live target before launch.
4. Confirm the active Gnosis registry, key broadcast, registrant, gas coverage and limits with the Shutter operator. A [December 12 registration](https://gnosis.blockscout.com/tx/0x25c3f8fdf357a60993f4d9c73d51e70cddac3171f4bd0fb33aeb8966da9138ad) points to registry `0x0baaeA85a5aa87603772cccDd41a07c7D712CEE4`. Broadcast `0x4624d7dC78A5334D79b81e1A3010942951d9BbEB` matched the public API's 96-byte eon 1 key at finalized Gnosis block 49,758,818. Treat these as candidates pending confirmation. The older pair in the [research notes](../research/shutter-setup.md) differed.
5. On Base, both expected schema records were absent on December 12. With a trusted Base RPC, check `bun run register-schemas --chain 8453 --check`. Only Afo runs `bun run register-schemas --chain 8453 --account ACCOUNT_FILENAME --execute` with a funded Foundry keystore after reviewing the missing schemas. Recheck both records. Keep the keystore off Vercel.

### Build and check each mainnet target

The hosted checks apply to every release. The local wrapper steps below are for protected rehearsals and owner-operated recovery only.

Use the repository root and keep the [root build command](../../vercel.json) in force. It runs `build:hosted` with the pinned Bun binary. Only this step runs the mainnet checks. The Node function build invokes `vercel-build` once more, which builds offline. Check the protected build log for one successful preflight before admitting participants. Configure these settings independently on the selected Vercel target.

- Set `SHUTTER_MODE=mainnet`, `SHUTTER_API_BASE=https://shutter-api.shutter.network`, a Gnosis chain 100 `SHUTTER_RPC_URL`, and the confirmed `SHUTTER_REGISTRY_ADDRESS`, `SHUTTER_KEY_BROADCAST_ADDRESS` and `SHUTTER_REGISTRANT_ADDRESS`.
- Set `EAS_CHAIN_ID=8453`, the EAS address and both UIDs listed above, a private `BASE_RPC_URL`, a browser-safe Base `VITE_BASE_RPC_URL`, the public `VITE_REOWN_PROJECT_ID`, and an Ethereum `MAINNET_RPC_URL` for ENS. Keep `DEV_ENDPOINTS_ENABLED=0` and omit mock settings.
- Use a fresh checkout of the protected branch. Confirm its tip is the reviewed commit with green CI. Before either mainnet upload the wrapper checks tracked and untracked changes, verifies `origin` points to `wefa-labs/critter-crumbs` on GitHub and compares `HEAD` with the live branch using `git ls-remote`. A missing or unreachable branch stops the upload. This comparison depends on restricting who can update the branch.
- Locally set the matching `VERCEL_DEPLOY_BRANCH`, team and project IDs, `VERCEL_PLAN=pro` and region. Supply only the public origin, EAS settings, Shutter mode and API origin, browser Base RPC, dev flag and `MAINNET_NEON_HOST` (the intended pooled hostname alone). Do not pull Secrets locally.
- Run the full check and build. After authorization, `bun run deploy --mainnet --execute` uploads Preview. The wrapper supplies the GitHub branch metadata and public expectations using [Vercel CLI build variables](https://vercel.com/docs/cli/deploy). The protected build compares those with its actual environment, reads the migration ledger, authenticates Shutter and verifies its finalized eon key, then checks both Base schemas before building the page. A failure blocks publication. For manual uploads, always use the wrapper. Keep its `CC_*` expectations out of project variables.
- Check the actual domain, origin protections, disabled dev routes, CSP and Reown pairing. Run the [synthetic rehearsal](rehearsal.md) with the intended contributors. A green build alone cannot prove timed key release.

### Production and recovery

For the first launch only, use a separate empty migrated production database after rehearsal. For later updates, preserve the production database, session secret and Shutter configuration. Use production-only `PRODUCTION_DATABASE_URL`, `PRODUCTION_SESSION_SECRET` and `SHUTTER_API_KEY`. Keep previous deployment IDs and preserve testnet data. For manual recovery only, Afo runs `bun run deploy --production --execute` from the reviewed release branch. Verify the final origin is `https://crittercrumbs.app`, confirm “Live · Mainnet”, then test sign-in and a saved change before admitting participants.

Before a real feast opens, Afo can restore the prior deployment with its original settings. Once a live registration exists, pause new activity and recover with a compatible mainnet build, the same database, session secret and Shutter deployment. Never point an active feast at testnet or reset its registration. Keep results within the burrow. Payments happen separately.

# Set up a rehearsal deployment

Use the sections below only for Chiado and Base Sepolia. For both mainnet targets, follow [Moving production to mainnet](#moving-production-to-mainnet), including its separate database, session, origin and authentication requirements.

Tracked follow-ups: [creator removal #16](https://github.com/wefa-labs/critter-crumbs/issues/16), [Shutter access #17](https://github.com/wefa-labs/critter-crumbs/issues/17), [mainnet deployment #18](https://github.com/wefa-labs/critter-crumbs/issues/18), [live rehearsal #19](https://github.com/wefa-labs/critter-crumbs/issues/19), and [hosting setup #20](https://github.com/wefa-labs/critter-crumbs/issues/20). Q8's authority/visibility decision is recorded; removal itself is not implemented by this tooling change.

## 1. Review the core

Paste this into another Codex session:

```text
Read docs/build/review-phase-2.md and carry out that independent review of PRs #3–#14. Use a separate worktree. Report concrete findings and merge readiness. Do not merge, deploy, send transactions, or post comments.
```

The [full prompt](review-phase-2.md) pins the original core head and requires the reviewer to check current PR heads. This deployment-support follow-up is a separate review.

## 2. Create Neon databases

For the first rehearsal, one empty Neon project/database and its initial branch are enough. Use the default branch name or call it `staging`; the application reads its connection string and does not depend on the name. This does not require a Vercel custom Staging environment: use a stable Preview deployment. Keep future real production data separate from this rehearsal database.

Choose Neon's region before creation; all its branches share that region. AWS N. Virginia (`aws-us-east-1`) pairs with Vercel `iad1` if that geography suits the group. Keep the normal local tests on PGlite. [Neon regions](https://neon.com/docs/introduction/regions), [Vercel regions](https://vercel.com/docs/functions/configuring-functions/region)

The following is an optional expanded layout when PR previews and live database tests are needed:

| Branch/database | Use |
|---|---|
| `fixtures` in the nonproduction project | Clean, migrated, synthetic parent for new PR/test branches |
| `staging` from `fixtures` | Persistent rehearsal state; disable expiry |
| `preview/<git-branch>` from `fixtures` | Optional isolated PR deployment; remove after review |
| `test/<run-id>` from `fixtures` | Disposable branch for `bun run test:api:neon` |
| `production` in a separate production project | Persistent real data; initialize empty when production is ready |

These are suggested Neon branch names, not automatic Git mappings. A separate `fixtures` parent can wait until isolated preview/test branches are useful. Do not create a fresh database for every redeploy of staging. Ordinary Neon branches include parent rows; deriving previews from production would expose real group data. Schema-only cloning also drops the migration ledger rows, which the current migration runner cannot safely bootstrap over existing tables. Use an empty database plus migrations. [Neon branching](https://neon.com/blog/practical-guide-to-database-branching)

In Neon, select the intended branch → **Connect** → database and role → pooled connection string. Store it as server-only `DATABASE_URL`. The existing server uses the Neon driver. Run these commands with the environment scoped to the intended nonproduction branch:

```sh
bun run migrate
bun run seed --database --phase draft
```

The seed creates public deterministic test accounts and draft feasts. Run it only against fixtures/rehearsal data. Never fund those test accounts. Migrations are separate from the Vercel build and must run serially; this runner does not coordinate simultaneous migration jobs.

Automatic Neon/Vercel preview branching can come later. Verify which Neon project/default parent it clones and which variable it injects. One Git branch can share a Neon branch across multiple deployments; cleanup is not necessarily immediate when a PR closes. Do not connect the real production project as the preview parent. [Integration details](../research/deployment-hosting.md)

## 3. Create the Vercel project

Import `wefa-labs/critter-crumbs`; keep the repository root. Most of the values below are already declared in `vercel.json`: let Vercel read that file instead of entering duplicate dashboard overrides. Check the root and Node major, then choose the project-specific region and environment variables.

The root is the deployment boundary for both the Vercel route exports in `api/` and the workspaces under `packages/`. All server implementation now lives in `packages/api/src`, exposed through `@critter-crumbs/api`; `api/index.ts` only re-exports its default handler. The app, core and shared code remain sibling workspaces. Choosing `packages/app` would change that boundary and leave the top-level function outside it. A workspace layout does not require each package to be a separate Vercel project.

The custom install command pins and verifies Bun 1.4.2 and disables dependency install scripts. The custom build compiles the shared/core workspaces before building Vite; `dist` is the resulting static output. These are repository build requirements that a generic framework default does not capture. The Other preset avoids selecting an independent framework build at the root. Node 22 follows the current toolchain contract; region alignment reduces API/database latency.

| Setting | Value |
|---|---|
| Framework Preset | **Other** |
| Root Directory | Repository root (`.`), not `packages/app` |
| Node.js Version | **22.x** |
| Install Command | `node scripts/install-bun.mjs && .vercel/bun/bin/bun install --frozen-lockfile --ignore-scripts` |
| Build Command | Keep the pinned `build:hosted` command from `vercel.json` |
| Output Directory | `dist` |
| Function Region | Match Neon, e.g. `iad1` for AWS N. Virginia |

The committed install/build/output settings are authoritative. Vercel manages Node patch versions; local verification uses 22.22.1 and Bun 1.4.2. [Build configuration](https://vercel.com/docs/builds/configure-a-build), [Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)

**Plan decision:** the API is one function, `api/index.ts`, within Hobby's limit of 12. Vercel counts one per source file under `api/`, so a second file there adds a second function. [Function limits](https://vercel.com/docs/functions/runtimes#functions-created-per-deployment)

The count was not the only obstacle to Hobby. A Hobby team [cannot connect a repository owned by a GitHub organization](https://vercel.com/docs/limits), which rules out the current Git releases and PR previews, and Hobby is for [personal or non-commercial use](https://vercel.com/legal/terms). Production stays on the existing Pro team and the deployment wrapper still requires `VERCEL_PLAN=pro`. No plan was bought or changed for this.

### API routing and rollback

`vercel.json` rewrites each API path to `/api`. To add a route, add its handler in `packages/api/src/api.ts` and its rewrite; the API tests fail without the rewrite. Unlisted paths keep Vercel's own 404.

Before merging a change to this routing, open the PR's protected Preview signed in to Vercel but not to the app. A JSON 503 means the Preview lacks its server settings and proves nothing.

- `/api/me` returns a JSON 401;
- `/api/feasts/00000000-0000-4000-8000-000000000001` returns a JSON 404, which shows that the function reads the original path (a 400 means it does not);
- `/api/unfiled` returns Vercel's plain 404.

If production misroutes after a merge, Afo restores the previous deployment in Vercel, then the merge is reverted in a normal PR. Packaging has no migration, variable or cookie change, so the two layouts can replace each other on the same database and session secret.

For a stable staging URL, set `APP_ORIGIN` to its exact HTTPS origin without a trailing slash. When a Vercel preview has no explicit origin, use its unique deployment URL, which the server reads from `VERCEL_URL`. Production requires an explicit origin. [Branch-specific variables](https://vercel.com/docs/environment-variables)

Set the following variables in **Preview**, scoped to the rehearsal Git branch. Production gets separate values later. Local command variables do not provision Vercel project variables.

| Variable | Rehearsal value |
|---|---|
| `DATABASE_URL` | Pooled connection for Neon `staging` |
| `SESSION_SECRET` | Independent random secret, at least 32 characters; generate/store privately |
| `APP_ORIGIN` | Exact stable rehearsal HTTPS origin, or omit to use the Vercel preview deployment URL |
| `DEV_ENDPOINTS_ENABLED` | `0` |
| `SHUTTER_MODE` | `chiado` |
| `SHUTTER_API_BASE` | `https://shutter-api.chiado.staging.shutter.network` |
| `SHUTTER_API_KEY` | Omit for Chiado |
| `SHUTTER_RPC_URL` | `https://rpc.chiadochain.net` or a Chiado RPC provider |
| `SHUTTER_REGISTRY_ADDRESS` | `0x2693a4Fb363AdD4356e6b80Ac5A27fF05FeA6D9F` |
| `SHUTTER_KEY_BROADCAST_ADDRESS` | `0x46D286f0F3D42b726B1bdc241FA4b8b5BC881A0f` |
| `SHUTTER_REGISTRANT_ADDRESS` | `0xd150bbf86C686de1a25820A94c2C2397e0bC54ab` |
| `EAS_CHAIN_ID` | `84532` (Base Sepolia) |
| `EAS_ADDRESS` | `0x4200000000000000000000000000000000000021` |
| `EAS_BALLOT_SCHEMA_UID`, `EAS_RESULT_SCHEMA_UID` | Exact UIDs printed by `bun run register-schemas --chain 84532` |
| `BASE_RPC_URL` | Server-side Base Sepolia RPC |
| `VITE_BASE_RPC_URL` | Browser-safe Base Sepolia RPC; any embedded token is public |
| `VITE_REOWN_PROJECT_ID` | Public Reown project ID. Allow the exact app origin in Reown and set this variable in Vercel before building. Deployments that already set `VITE_WALLETCONNECT_PROJECT_ID` can keep using it. |
| `MAINNET_RPC_URL` | Ethereum mainnet RPC for ENS, optional if ENS is not being exercised |

Do not set `MOCK_SECRET`, Foundry account/password settings, or local dev overrides on Vercel. Hosted previews run with production-style runtime checks and cannot use mock mode. Use `bun run dev:local` for mock work.

The table above applies only to testnet. Both Base schemas need separate registration on chain 8453 for mainnet.

## 4. EAS and Shutter setup commands

Use the pinned local toolchain and an ignored local environment. Contract writes use Foundry `cast` and an encrypted keystore account; the script never requests or reads a raw private key. Foundry 1.7.1 is the locally verified CLI version, with no added JavaScript dependency. Use an existing account under `~/.foundry/keystores`, or create a fresh one with Foundry's hidden password prompt. Do not paste secrets into chat, shell history or tracked files.

```sh
# Creates the default keystore directory and a new encrypted account:
cast wallet new --password
```

Creation is a separate local operation performed by you. This command prints the encrypted keystore path and public address; use its generated filename as the account name. Replace `ACCOUNT_FILENAME` below with that filename. The explicit `--password` flag selects encrypted output in the default directory; plain `cast wallet new` prints a raw private key. During transaction execution, Foundry prompts for the keystore password through the controlling terminal. Use your interactive terminal. `FOUNDRY_ACCOUNT` is an optional local default instead of `--account`. No password environment variable or password file is needed.

```sh
# Offline: prints the two exact schemas, deterministic UIDs and prepared requests.
bun run register-schemas --chain 84532

# Read-only RPC check. Missing schemas produce a nonzero exit status.
bun run register-schemas --chain 84532 --check

# Explicit chain write, to run only after review and funding a dedicated signer.
# Requires BASE_RPC_URL and your named Foundry keystore account.
bun run register-schemas --chain 84532 --account ACCOUNT_FILENAME --execute

# Read-only Shutter API/RPC consistency check; needs no signing key.
bun run check:shutter
```

EAS already has contracts on Base/Base Sepolia, so this uses Foundry `cast send`; no new Solidity contracts need deploying. The schema command registers only missing schemas on the existing registry, waits for two confirmations, then reads them back. It prints each submitted transaction hash before waiting. If submission or confirmation fails, inspect that transaction and signer nonce before retrying; a lost response is not proof that nothing was sent. The wrapper never automatically reruns a failed Cast invocation; Foundry's own RPC transport can retry requests. A schema is skipped when already registered with the exact expected fields. The existing viem client performs read-only schema/receipt verification; all signing and broadcasting is delegated to Foundry. [Foundry keystore and send behavior](../research/foundry-keystore.md)

`check:shutter` validates the configured origin, chain, finalized contract code, identity derivation, eon key and registry getter. Chiado uses anonymous access. Mainnet requires authenticated access on both Preview and Production through the protected root build. The check never registers a feast. Confirm the current signer with the operator and test timed key release in the synthetic rehearsal.

The [Get Started guide](https://docs.shutter.network/docs/protocol/api/get_started) warns that its examples may be outdated. Follow the [API reference](https://github.com/shutter-network/shutter-api/blob/a1755713419611ae2743e8c7cb7f6e69c86681f2/README.md). The [older contract pair](../research/shutter-setup.md) failed the eon-key comparison. The [December 12 candidate](#rehearse-on-mainnet-in-preview) matched the public key. Operator confirmation and the authenticated check are still required.

If operator confirmation is outstanding, ask about the candidate pair.

> Please confirm the active Gnosis registry, key-broadcast contract and API registrant, along with registration gas coverage and rate limits. Does the registry and broadcast pair associated with the [December 12 registration](https://gnosis.blockscout.com/tx/0x25c3f8fdf357a60993f4d9c73d51e70cddac3171f4bd0fb33aeb8966da9138ad) serve the current API?

The current reference lists `loring@brainbot.com` for higher-limit keys. No account was registered and no message was sent by Codex.

## 5. Deploy after setup and review

The wrapper uses the installed Vercel CLI and generates a local deployment config with the selected function region and real browser RPC/Shutter origins in the document CSP. The committed scaffold still contains placeholder CSP origins, so do not use automatic Git deployments as proof that the real-service setup is complete. Before adopting automatic deploys, commit reviewed environment-appropriate packaging/CSP/origin configuration or add equivalent CI generation.

Configure `VERCEL_PROJECT_ID`, `VERCEL_ORG_ID`, `VERCEL_PLAN=pro`, `VERCEL_REGION`, and `VERCEL_DEPLOY_BRANCH` locally; authenticate the Vercel CLI yourself with telemetry disabled (`VERCEL_TELEMETRY_DISABLED=1`). Check out the exact Git branch named by `VERCEL_DEPLOY_BRANCH`, and scope the Preview variables above to that same branch. For example, once the reviewed commits are on your chosen `staging` branch, use `git switch staging` and `VERCEL_DEPLOY_BRANCH=staging`. The wrapper rejects a different checkout or incorrect EAS address/schema IDs, and disables CLI telemetry. Make local preflight settings match the target's configured Vercel variables. The wrapper does not upload secrets, synchronize project variables, migrate or seed databases, register schemas, or attest results. It cannot prove that remote variables match local values.

```sh
bun run check
bun run build
bun run deploy                 # prints the plan; no network or deployment

# After the intended Neon migration, EAS registration and project variables:
bun run deploy --execute       # checks EAS/Shutter, then deploys Preview

# For mainnet follow the separate protected build and release steps above.
```

The Preview command publishes a testnet deployment. Mainnet production deployment is reserved to Afo after the separate mainnet gates pass.

After the first rehearsal deployment, run the opt-in API suite on a disposable Neon test branch, then exercise one authorized live Chiado/Base Sepolia feast through the reviewed core interfaces: sign in, gather, scatter/resubmit, wait for close and release, independently tally, and compare result hashes. Record the schema IDs and transaction evidence without credentials. Phase 3 can add the browser path; the current core has no UI for this flow.
