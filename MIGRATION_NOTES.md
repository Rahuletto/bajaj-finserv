# Vercel → Cloudflare Workers migration notes (vinext)

Repo: `Rahuletto/bajaj-finserv` — Next.js 16.4 app, `main` branch.
Cloudflare account id: `d2267056f058af69ac9143bf085cf92a` (identifier only; no secret values recorded here).
Vercel project: `graph-marban` / `prj_ifAzW8GFhn4uZnHobmxeguqDEiTi` (legacy after this migration).

## Grounding docs (fetched 2026-12-07)

- `https://vinext.dev/docs/getting-started/migrating` — migration is **non-destructive**:
  `vinext init` leaves Next.js scripts/source in place and adds parallel `*:vinext` scripts.
  Manual path: `vinext check` → `vinext init` → run both toolchains.
  In non-interactive/agent mode, Cloudflare init requires all three of `--cdn-cache`,
  `--data-cache`, `--image-optimization`.
- `https://vinext.dev/docs/deploying/cloudflare`:
  - init creates/updates `vite.config.ts` and creates `cloudflare.config.ts`; commits source
    configs, leaves generated Cloudflare Build Output gitignored.
  - TS projects: add `.cloudflare/types` to `tsconfig.json` `include`; generated files stay
    gitignored; `cf workers types` generates them before a standalone typecheck.
  - Set `accountId` top-level in `defineConfig` in `cloudflare.config.ts`, or
    `CLOUDFLARE_ACCOUNT_ID`. CI uses `CLOUDFLARE_API_TOKEN`.
  - Deploy: `npx @vinext/cloudflare deploy` (validates setup, builds all Vite envs, deploys
    the application Worker's Build Output via `cf`).
  - **Secrets**: server code runs in the Worker; vinext does not copy `.env`/shell values in.
    Declare each server-only variable in the Worker `env` with `bindings.secret()` /
    `bindings.text()`. Workers expose string bindings on `process.env` with Node compat and
    compat date >= 2025-04-01, which the generated config uses — so existing
    `process.env.*` reads keep working.
  - `.dev.vars*` replaces `.env` and shell variables entirely for declared secrets; a
    `.dev.vars.example` with names only is safe (no values).
  - **Middleware / static files**: generated config uses
    `runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"]`,
    `htmlHandling: "none"`, `notFoundHandling: "none"` so Next.js proxy/middleware runs for
    `public/` files but hashed `/_next/static` assets skip the Worker.
  - `output: "export"` apps omit these settings; this app's `next.config.ts` is empty, so the
    recommended proxy-first config applies.

## Pre-migration project inventory

- `next.config.ts`: empty `NextConfig` — no known incompatibilities.
- `proxy.ts`: Next.js 16 `proxy` + `proxyConfig.matcher: ["/bfhl"]`; sets CORS headers and
  answers `OPTIONS` with 204. Recognized by `vinext check`; generated `runWorkerFirst`
  patterns preserve middleware behavior for `public/` files.
- `app/bfhl/route.ts`: `export const runtime = "edge"`, GET/POST JSON handler.
- `lib/bfhl/index.ts`: reads `process.env.USER_ID`, `process.env.EMAIL_ID`,
  `process.env.COLLEGE_ROLL` at request time → declared as `bindings.secret()` in
  `cloudflare.config.ts`. Only the **names** appear in `.dev.vars.example`; no values in
  the repo or CI.
- `vercel.json`: `buildCommand: bun run build`, `installCommand: bun install`,
  `framework: nextjs`. **Kept intentionally (additive-only rule) but is now LEGACY** —
  the Workers deploy workflow does not use it. It can be removed in a later, explicitly
  destructive cleanup.
- Tooling: bun 1.4.5, node 26.13.1 locally; scripts use oxlint/oxfmt; no CI workflows before this change.

## Commands & results

- `git status --short --branch` → clean `## main...origin/main`, HEAD `0ce9b57`.
- `opencode plugin list` → `host-recorder` present (no selftest needed; no `~/.config/opencode/tools/`).
- `bun install` → 488 packages installed (bun 1.4.5).
- `npx --yes vinext check` → **exit 0, 100% compatible (8 supported, 0 partial, 0 issues)**.
  - Imports 2/2: `next/font/google` (self-hosted with fallback metrics), `next/server`
    (`NextRequest`/`NextResponse` supported).
  - Libraries 1/1: `tailwindcss`.
  - Structure: App Router, 1 page, 1 layout, 1 route handler, **`proxy.ts` (Next.js 16) recognized**.
  - No findings against `next.config.ts` (empty config) or `proxy.ts`. `export const runtime =
    "edge"` in the route handler was not flagged.
- `npx --yes vinext init --platform=cloudflare --cdn-cache=none --data-cache=none --image-optimization=none --no-prerender`
  → **exit 0**. Conservative non-interactive choice: no cache, no image optimization, no
  prerender. Generated `vite.config.ts`, `cloudflare.config.ts`, `*:vinext` scripts; added
  `"type": "module"`; added `/dist/`, `.vinext/`, `.cloudflare/` to `.gitignore`.
  Existing `dev`/`build`/`start`/`lint*` scripts and `vercel.json` untouched.
  - init also upgraded `react`/`react-dom` 19.2.4 → `^19.3.1` (its own behavior, not a removal).
- `npx --yes cf workers types` → exit 0, wrote `.cloudflare/types/index.d.ts` (gitignored).
- `npx --yes tsc --noEmit` → initially **exit 2 with 4 real errors**: `req.json()` and
  `res.json()` now typed `unknown`, plus a guard on a nullable body. Patched minimally:
  - `app/bfhl/route.ts`: cast parsed body to `{ data?: string[] } | null` and guard `!body`.
  - `app/page.tsx`: cast error JSON to `{ error?: string }`.
  Re-run → **exit 0**.
- `bun run lint` → **exit 0** (2 pre-existing `unicorn(no-array-sort)` warnings in
  `lib/bfhl/index.ts`; left unchanged — warnings, not failures).
- `bun run build:vinext` → **exit 0**. Route table: `? /`, `λ /bfhl`. Emits non-fatal
  `[INEFFECTIVE_DYNAMIC_IMPORT]` warnings from vinext internals and a "route classification
  unknown" note (static analysis limitation) — not build failures.
- `bun run build` (Next.js) → **exit 0**; page/layout still prerender, `/bfhl` dynamic,
  Proxy (Middleware) present. Confirms the original toolchain remains intact.
- `npx --no-install @vinext/cloudflare --help` → resolves locally to
  `vinext-cloudflare v1.5.0`; the workflow's `npx --yes @vinext/cloudflare deploy` therefore
  uses the lockfile version, not an arbitrary registry latest.

## Files added / changed

Added:
- `vite.config.ts` — `vinext()` + `cloudflare()` plugin with `rsc` → `ssr` child environment.
- `cloudflare.config.ts` — Worker `bajaj-finserv`, entrypoint `vinext/server/fetch-handler`,
  compatibility date `2026-12-07`, static-asset `runWorkerFirst` proxy semantics, `ASSETS`
  binding, and `bindings.secret()` for `COLLEGE_ROLL`, `EMAIL_ID`, `USER_ID`.
- `.dev.vars.example` — **names only** (`COLLEGE_ROLL`, `EMAIL_ID`, `USER_ID`), empty values.
- `.github/workflows/deploy-workers.yml` — Node 22 + Bun 1.4.5, frozen lockfile install,
  Next build gate, lint gate, `cf workers types` + `typecheck` gate, `build:vinext`,
  then `npx --yes @vinext/cloudflare deploy` on push to `main`. Credentials come from
  `secrets.CLOUDFLARE_API_TOKEN` and `vars.CLOUDFLARE_ACCOUNT_ID || secrets.CLOUDFLARE_ACCOUNT_ID`.
  No tokens or account values hardcoded.
- `MIGRATION_NOTES.md` — this file.

Changed:
- `package.json` — `*:vinext` scripts, `typecheck` script, `"type": "module"`, vinext/CF deps.
- `bun.lock` — dependency updates from init.
- `tsconfig.json` — added `.cloudflare/types` to `include`.
- `.gitignore` — generated output dirs (from init) plus `.dev.vars`/`.dev.vars.*` with
  `!.dev.vars.example` so real local values are never committed.
- `app/bfhl/route.ts`, `app/page.tsx` — minimal type-safety fixes for typecheck gate.

## Blockers / operator actions before the first deploy

1. GitHub Actions needs `CLOUDFLARE_API_TOKEN` (secret) and `CLOUDFLARE_ACCOUNT_ID` (variable
   or secret). None were present in Actions at migration time; intentionally not set here.
2. The three app secrets `COLLEGE_ROLL`, `EMAIL_ID`, `USER_ID` are declared with
   `bindings.secret()`. A first deploy **fails while a declared secret has no value**, and a
   secret cannot be set on a Worker that does not exist yet. Bootstrap once with the locally
   authenticated wrangler/cf login, following the vinext docs: build, then
   `npx cf deploy --prebuilt --mode production --secrets-file <file>` with values supplied
   out-of-band, or create the Worker then set the three secrets with
   `npx cf workers secrets update <NAME> --worker bajaj-finserv --type secret_text`.
   No values are stored in this repo or passed through the workflow.
3. No deployment was performed from this thread (per scope), and the PR is left unmerged.
4. `vercel.json` is legacy but retained; Vercel project/domain cutover is a separate decision.

## Environment note

`/tmp` tmpfs hit the user disk quota right after `bun install`; cleared only stale,
regenerable `.next/cache` webpack caches in unrelated local verification checkouts
(`main-verify`, `pr5-verify`, `lifeline-alert`). No source files or active builds affected.

## Pull request

- Branch: `feat/cloudflare-workers`, commit `b55343c`.

## Additive CI hardening (post-audit)

Added a `Check Cloudflare credentials` step immediately before the deploy step in `.github/workflows/deploy-workers.yml`, using the same explicit non-empty guards as the nandhu-secret workflow: `test -n "$CLOUDFLARE_API_TOKEN"` and `test -n "$CLOUDFLARE_ACCOUNT_ID"`, each with an actionable `::error::` annotation and `exit 1`. This makes a missing credential fail fast with a clear message instead of an opaque CLI error; only credential names appear, never values.

Everything else is unchanged, including the `main` trigger and `npx --yes @vinext/cloudflare deploy`. No deploy was run. YAML parse check: `python3 -c 'import yaml; yaml.safe_load(open(".github/workflows/deploy-workers.yml"))'` → exit 0.
- PR: https://github.com/Rahuletto/bajaj-finserv/pull/5 (base `main`). **Not merged.**
