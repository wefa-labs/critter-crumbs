# Development dependency audit

The first full installation with npm 11.19.1 reported 18 high and one critical finding, including inherited findings, in the Vercel and EAS development dependency trees. Runtime-only installation had no reported vulnerabilities. The full audit remains enabled for development dependencies too.

Targeted overrides select patched published packages. Most retain the same major version. Undici 5 → 6, serialize-javascript 6 → 7, and the pre-1.0 adm-zip/tmp changes cross the requesting package ranges; they require explicit tool verification. The EAS library, Vercel CLI, and actual Node bundler must be exercised after installation. This does not prove every unused Hardhat or Vercel framework path.

| Requested transitive package | Patched version | Advisory evidence |
|---|---|---|
| `path-to-regexp@6.1.0` | `6.3.0` | [Backtracking expressions](https://github.com/advisories/GHSA-9wv6-86v2-598j) |
| `path-to-regexp@8.2.0/8.3.0` | `8.4.2` | [Optional groups](https://github.com/advisories/GHSA-j3q9-mxjg-w52f) |
| `undici@5` | `6.28.0` | [WebSocket resource exhaustion](https://github.com/advisories/GHSA-vxpw-j846-p89q) |
| `tar@7.5.7` | `7.5.22` | [Decompression limits](https://github.com/advisories/GHSA-23hp-3jrh-7fpw), [recursive paths](https://github.com/advisories/GHSA-r292-9mhp-454m) |
| `adm-zip@0.4.16` | `0.6.0` | [Crafted ZIP allocation](https://github.com/advisories/GHSA-xcpc-8h2w-3j85) |
| `serialize-javascript@6.0.2` | `7.1.0` | [Code injection](https://github.com/advisories/GHSA-5c6j-r48x-rmvq) |
| `tmp@0.0.33` | `0.2.7` | [Directory escape](https://github.com/advisories/GHSA-ph9p-34f9-6g65) |
| `minimatch@10.1.1` | `10.2.6` | [Nested extglobs](https://github.com/advisories/GHSA-23c5-xmqv-rm74) |
| `js-yaml@4.1.1` | `4.3.2` | [Quadratic processing](https://github.com/advisories/GHSA-5p4m-2wfm-xmqj) |

Versions, engine ranges, and licence metadata were checked through the packages' own npm registry records before changing the overrides. These are transitive development packages, not additions to the nine direct runtime dependencies. Tar and minimatch use BlueOak-1.0.0; the runtime licence allow-list remains unchanged. All overrides are exact in `package.json` and mirrored in `scripts/dev-overrides.json` for review enforcement. The fresh full audit and tool proof passed as recorded below; no advisory is suppressed.

The EAS 2.10.0 native ESM entry fails in Node 22 because it requests `isEqual` as a named export from CommonJS lodash. Its public `require` entry loads `EAS`, `Offchain`, and `SchemaEncoder` successfully. Use `createRequire(import.meta.url)` for the dev-only EAS cross-check tests; `scripts/development-tools.test.mjs` verifies that entry without implementing feast logic. This packaging issue is separate from the audit patches.

## Verified scope

After a fresh resolution from the reviewed manifests and eligible pins, installation reports 18 low and 28 moderate findings, with zero high or critical findings. Vercel's emitted dist function works with the patched tree, and the EAS public CommonJS entry loads. Final audit output is preserved in `docs/foundation/evidence.md`. Broader unused Hardhat and Vercel framework behavior remains outside this foundation's proof.

## Bun migration

Bun 1.4.2 imports the reviewed versions and override selectors. Its full audit reports six advisory records: three low and three moderate, with zero high or critical. Bun and npm count findings differently; the change from npm’s 46 affected development findings is not evidence of 40 fixes. Current command output is in `docs/foundation/evidence.md`.

## Late-October advisories — 25 October 2026

`bun audit --audit-level=high` reported six high findings on 25 October against the lockfile that passed on 18 October. The advisories were published or reviewed between 20 and 23 October. Vite's is cleared by Vite 7.3.7, a direct development dependency recorded in [the tooling review](tooling-update-2026-10.md). The others are transitive development packages, raised by overrides:

| Requested transitive package | Patched version | Advisory evidence |
|---|---|---|
| `undici@5` and `undici@>=6.7.0 <6.29.1`: the Vercel CLI, its Node builder and Blob client, and the EAS SDK's Hardhat | `6.29.1` | [Excessive content-encodings](https://github.com/advisories/GHSA-xjj6-f33q-929c) |
| `undici@>=7.0.0 <7.30.1`: the Vercel Sandbox client | `7.30.1` | [Excessive content-encodings](https://github.com/advisories/GHSA-xjj6-f33q-929c) |
| `follow-redirects@<1.16.1`: solc, through the EAS SDK's Hardhat | `1.16.1` | [Array-form headers](https://github.com/advisories/GHSA-q3jh-wrc6-jgq8), [sensitive-header escaping](https://github.com/advisories/GHSA-8r9p-f939-6h3c) |
| `zod@>=4.0.0 <4.6.6`: the Vercel CLI, its auth and config packages and its Sandbox client | `4.6.6` | [Oversized constrained collections](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) |

The undici selectors keep their earlier shapes with raised bounds; they selected 6.28.1 and 7.29.1 before. The follow-redirects and zod selectors are new. `undici@5` already crossed to 6 in September, as described above; the other selectors stay within the major their dependents request. Each patched archive was downloaded into its own directory and matched its registry SHA-512 and SHA-1; each is MIT and was published more than seven days before resolution.

| Package | Version | Gzip bytes | Own licence SHA-256 | Archive integrity |
|---|---|---:|---|---|
| [`undici`](https://registry.npmjs.org/undici/6.29.1) | `6.29.1` | 297,796 | `a6db8096b2707bc0102d256917d4d33f298ba36d8c3f25de067a2b5bb379db27` | `sha512-EvRlUt/QqAEvXdQeRMYUfwOQsfzpDztykrG2owGEE/rBOBoYv9uF39ZzsNDh4lTFHhTr2XOZjKkYgueD12ZmGA==` |
| [`undici`](https://registry.npmjs.org/undici/7.30.1) | `7.30.1` | 405,247 | `a6db8096b2707bc0102d256917d4d33f298ba36d8c3f25de067a2b5bb379db27` | `sha512-03KrMbjIFDWQR5RNPrSw3bd1r12JpyFQl9/yxjUbJtqkjmllqC5lFjZh6ujeuJCKr8EOQvRW872Oy/az+nLYxg==` |
| [`follow-redirects`](https://registry.npmjs.org/follow-redirects/1.16.1) | `1.16.1` | 10,076 | `bfa8a54bb952ccda79f0f1889721d108f5b605babbb2b8a3705ffb52f4132eb7` | `sha512-FNvFGzoMLWmE6Yj9spb/zjd7yiNCHiAW9/Tg9CXrQ8wuu32HtlJOwWO11OJafl5FfY3DxTdQ0vj42zU1kvv5jg==` |
| [`zod`](https://registry.npmjs.org/zod/4.6.6) | `4.6.6` | 1,141,937 | `3f1189b28e3866e0d979968d466b78f813f76827cfdca1fbb124cc0a5c8841f8` | `sha512-4UmzQUF5fxvfcYHlbjBmejU+w+hbDnWFx4aS8kBx7nPBHcO2SqPbpAG8snbdg+Xse4pRefR98hgjFgIMCI/UhA==` |

zod 3.22.4 has no fixed release: the advisory covers every version below 4.6.6. Four of the Vercel CLI's builders pin it exactly (`@vercel/backends`, `@vercel/express`, `@vercel/hono` and `@vercel/python-analysis`), and the newest release of each still does (22.0.2 for the first three, 0.15.2 for the last). An override across the major would change those builders' validation code in ways this repository cannot exercise, so `check:audit` ignores GHSA-mrhx-c7xc-m3w5, as it ignored braces from 6 October. Bun ignores an advisory as a whole, so this would also pass a zod 4 copy below 4.6.6; the override is what keeps those fixed. The builders validate this repository's own configuration, never a member's input. Nothing in the app or the functions imports zod: abitype, under viem, declares it as an optional peer for its separate `abitype/zod` entry, which viem does not load.

With the overrides and that ignore, `bun audit --audit-level=high` finds nothing at or above high: 786 packages checked, 11 findings below high, 1 ignored. Without the new ignore it reports exactly one: zod 3.22.4. The braces advisory, GHSA-vfj7-8cjw-p6xm, was withdrawn on 23 October, so its ignore matched nothing; with Afolabi's go-ahead it was removed on 25 October, and a new braces advisory would be enforced again.

## follow-redirects 1.16.2 — 2 November 2026

`bun audit --audit-level=high` failed on 2 November against the lockfile that passed on 25 October, with one finding: [GHSA-mrwp-f3q8-3g9p](https://github.com/advisories/GHSA-mrwp-f3q8-3g9p), high (CVSS 5.9, CWE-201), "Cross-realm sensitiveHeaders arrays are discarded and custom credentials can follow redirects", affecting `>=1.16.0 <=1.16.1`. It covers the 1.16.1 the 25 October override selected. The advisory reached Bun's audit feed between those two runs; its publication date was not retrieved. The selector is raised to `follow-redirects@<1.16.2` → `1.16.2` in `package.json` and the reviewed list (`scripts/dev-overrides.json`); solc, through the EAS SDK's Hardhat, is still the only package that requests it (`^1.12.1`), and nothing in the app or the functions imports it.

| Package | Version | Published | Gzip bytes | Own licence SHA-256 | Archive integrity |
|---|---|---|---:|---|---|
| [`follow-redirects`](https://registry.npmjs.org/follow-redirects/1.16.2) | `1.16.2` | 25 October 2026, 21:32 UTC | 10,606 | `bfa8a54bb952ccda79f0f1889721d108f5b605babbb2b8a3705ffb52f4132eb7` | `sha512-/kVP2U8z596Ia0gwFrwyIeo74ta5aVmSeU1FfAUMAmcEP5EP7zydmag3SLiN64NaRKef3lxsq7i/g7ltJQDGow==` |

The archive was downloaded into its own directory and matched the registry's SHA-512 and SHA-1 (`a233160dd1bc9b16cbbab43709e6adc7cc941c8c`). It is MIT, its licence file is byte-identical to 1.16.1's, and it declares no dependencies beyond the same optional `debug` peer. It was eight days old at resolution, past the seven-day `minimumReleaseAge` in `bunfig.toml`. Only this package changed in the lockfile.

With the override, `bun audit --audit-level=high` finds nothing at or above high: 786 packages checked, 13 findings below high, 1 ignored (zod 3, as above). `check:licenses` passes.

## es-toolkit 1.53.1, 24 December 2026

`check:audit` failed with one high finding, [GHSA-mc5p-3gj7-h877](https://github.com/advisories/GHSA-mc5p-3gj7-h877): `template` in es-toolkit's `compat` entry compiles attacker-controlled options into executable source, affecting `>=1.26.0 <1.53.1`. The lockfile held 1.44.0 and 1.45.1, both pinned exactly by WalletConnect packages under `@reown/appkit`, `@reown/appkit-controllers` and `@walletconnect/ethereum-provider`. `@walletconnect/universal-provider` 2.26.2, the newest, still pins 1.45.1, so the fix is the selector `es-toolkit@>=1.26.0 <1.53.1` → `1.53.1` in `package.json` and the reviewed list (`scripts/dev-overrides.json`).

This is a runtime package, despite this note's title. In the installed tree only `@walletconnect/universal-provider` and `@walletconnect/core` 2.26.0 import it, for `merge` and `isEqual` from `es-toolkit/compat`; nothing imports `template`.

| Package | Version | Published | Gzip bytes | Own licence SHA-256 | Archive integrity |
|---|---|---|---:|---|---|
| [`es-toolkit`](https://registry.npmjs.org/es-toolkit/1.53.1) | `1.53.1` | 30 October 2026, 15:12 UTC | 545,252 | `51f3674294d988d89dbebd31273baaeb3c697a15482d9699b14d1fded2e132a7` | `sha512-VhMc6IXmexu8iYFfL2aaAww6IvJTdHlqBLruLoEUs33YD4IcP5DdZcLOybMsMmmLsiy1c8PsiLsrM0DdIuuRUA==` |

The archive was downloaded into its own directory and matched the registry's SHA-512 and SHA-1 (`740294017da9f4ca052de31544648f3566b8ec5b`). It is MIT and declares no dependencies or install scripts. Its licence file differs from 1.44.0's only in punctuation and in dropping the note that credits Lodash and Underscore for parts of the compatibility layer. Only this package changed in the lockfile, which now holds one copy instead of two.
