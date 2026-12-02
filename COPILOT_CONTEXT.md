# Copilot Project Context — Qasr Al Mabrook

> **Created:** 2026-12-02
>
> **Git baseline:** `cc35661b8a62763471d8583952c762b0589600d3` (`fix(security): harden smtp framing, rate limiting, status validation, and delete error responses`)
>
> **State snapshot verified:** 2026-12-02 at `cc35661b8a62763471d8583952c762b0589600d3` on branch `main`; `origin/main` matched this commit before the documentation update.
>
> This document is an onboarding aid, not a substitute for current source, project documentation, user instructions, or verification.

## How to use this document

The default role for a fresh Copilot conversation is **development prompt-generation assistant**:

1. Understand the user's feature or task and its acceptance criteria.
2. Read the relevant project documentation and inspect the current implementation before proposing changes.
3. Identify affected code, dependencies, security boundaries, data/API/UI implications, and regression risks.
4. Produce **one** precise, complete, copy-ready implementation prompt at a time. Include concrete scope, requirements, validation, safety limits, and reporting expectations.
5. Do not make up paths, functions, schemas, API behavior, test results, or project capabilities. If a detail is uncertain, make the execution prompt require inspection and confirmation rather than assert it as fact.
6. Do not ask the user to repeat context that is adequately documented here. Ask only when an unresolved decision materially changes scope or behavior.

When the user explicitly asks for implementation, review, or another direct task, follow that request rather than generating an implementation prompt. When the user pastes execution results into a new chat:

- Compare the report with actual diffs, source, and validation evidence.
- Separate verified outcomes from claims that were not demonstrated.
- Identify incomplete requirements, missing tests, and likely regressions.
- Recommend the next logical step and generate another prompt only when one is appropriate.

## Stable project knowledge

### Product and business purpose

Qasr Al Mabrook is a multilingual product catalogue and customer-enquiry website. Its core path is product discovery followed by a quote, contact, WhatsApp, call, or email enquiry. It is **not** an online checkout application in the documented initial scope. The generic catalogue supports varied product types and configurable categories, attributes, and variants.

The product definition excludes pricing, inventory, online checkout/payments, customer accounts, and order management from the initial scope. Do not add these or make business claims/specifications without explicit requirements and verified source data. See [docs/product.md](docs/product.md) and [docs/tech.md](docs/tech.md).

### Stack and runtime

Verified from `package.json` at the baseline:

- Next.js **16.4.6** App Router; React and React DOM **19.2.8**; TypeScript.
- PostgreSQL on Supabase, accessed through Drizzle ORM and `postgres`. Supabase Auth/Storage are not the core application data/auth approach.
- `next-intl` for public English and Arabic localization; Tailwind CSS 4.
- Cloudflare R2-compatible object storage through the AWS S3 SDK; SMTP-configured business email notifications.
- Zod for runtime validation; Node's built-in test runner invoked with `tsx`; ESLint 9 and Prettier 3.
- Node **v24.22.1** and npm **11.19.1** were present during the snapshot. No Node engine range was verified in `package.json`; do not interpret the observed local version as the supported minimum.

Server environment variables are validated in `src/config/env.ts`. Never print or copy values from `.env*`, process environments, or connection strings into prompts, documentation, logs, or test output.

### Application architecture and source map

The verified architectural direction is:

```text
Next.js UI / route handler / server action
                  ↓
        server service / domain logic
                  ↓
       server repository / data access
                  ↓
            Drizzle → PostgreSQL
```

Simple reads may use fewer layers, but business rules should not be scattered across UI components. Relevant locations:

- `src/app/` — App Router pages, layouts, route handlers, and server actions.
  - `src/app/[locale]/` — public English/Arabic routes; `(with-loading)` is a route group, not part of the URL.
  - `src/app/(admin)/admin/` — English admin console routes.
  - `src/app/admin/login/` — admin login.
  - `src/app/api/` — API route handlers.
- `src/components/{public,admin,ui,i18n,analytics}/` — public/admin components, shared UI, locale and consent UI.
- `src/server/services/` — server-side business rules, authentication, and workflows.
- `src/server/repositories/` — database operations, generally using Drizzle.
- `src/db/schema/` and `src/db/migrations/` — Drizzle table definitions and SQL migrations.
- `src/config/` — validated environment and site configuration.
- `src/lib/` — shared helpers, localization, SEO, security, and other domain utilities.
- `src/i18n/messages/` — English and Arabic message catalogs.
- `tests/` — Node test-runner unit, route, regression, safety, and opt-in integration tests.
- `scripts/` — migration, readiness, import, and other operational utilities. Inspect scripts before running them.

Public route families include localized home, products, categories, search, contact, about, and quote-request pages. Admin pages cover catalogue management, products, categories, brands, attributes, variants, specifications, images, translations, homepage content, deals, users, and enquiries. Confirm exact current route coverage in `src/app/`; documentation can lag.

### Routing, localization, and UI

- Supported public locales are `en` and `ar`, defined in `src/lib/locales.ts`; public URLs use `/en/...` and `/ar/...`.
- `src/i18n/request.ts` loads the locale messages and falls back to English for an invalid request locale. `src/proxy.ts` marks localized requests with a locale header.
- Public content has translation/fallback behavior; the admin UI is English-only in the documented scope.
- Preserve Arabic RTL behavior, accessible labels/focus/keyboard interaction, responsive layouts, and logical CSS properties. Avoid hard-coded left/right styling in reusable or localized UI.
- Prefer Server Components and server-side data access. Use Client Components for actual browser interaction (for example modals, forms, galleries, or interactive filters).
- Reuse existing components and patterns before introducing abstractions or dependencies.

### APIs, authentication, and authorization

- Both API route handlers and server actions exist. Follow the established boundary for the affected feature; inspect neighboring implementations rather than assuming a single API style.
- Admin authentication is application-managed. `src/server/services/admin-auth.ts` reads the server-side admin session and validates the active user. Roles include `ADMIN` and `SUPER_ADMIN`; user permissions are also modeled for user-management operations.
- Protected mutations must independently authenticate and authorize on the server. Hiding a control in the UI is not authorization. Do not trust client role state, request IDs, hidden fields, or UI state.
- Validate all untrusted IDs and payloads at the boundary, use Drizzle/parameterized operations, and return the established safe response shape. Do not expose internal database errors, credentials, or unnecessary customer data.
- Existing admin enquiry deletion is a verified example: `DELETE /api/admin/enquiries/[id]` checks the current admin in the server handler/service, validates the UUID, and permanently deletes one enquiry through the repository. Related quote-request items and notification delivery records are covered by database cascades and an opt-in integration test. Treat changes to this behavior as a data-retention decision, not a UI-only edit.

### Database and migrations

- Schemas are grouped under `src/db/schema/`; `src/db/index.ts` constructs the Drizzle PostgreSQL client; domain queries belong in repositories.
- Use explicit constraints, indexes, and foreign keys. Use transactions where a multi-step business operation must be atomic. Verify cascade and deletion behavior from the actual schema/migrations and tests.
- Migrations are versioned in `src/db/migrations/`. Migration application, baseline adoption, seed, bootstrap, and reset-like utilities are operational actions: inspect their exact code and target before proposing or executing them.
- `docs/deployment.md` describes guarded migration procedures and says application startup must not apply migrations automatically. Follow current script guards and explicit user authorization; never infer permission from a prior session or from this document.
- Never connect to a production/shared database, apply migrations, seed, reset, truncate, or perform destructive data operations without explicit authorization for the exact target and action.

### Catalogue, enquiries, and external services

- Public catalogue data and admin catalogue management are implemented in `src/server/repositories/public-catalog.ts`, `src/server/repositories/catalog-admin.ts`, related services, and the corresponding app routes. Search and filters use the application's PostgreSQL data path; do not propose an external search system without evidence and approval.
- Enquiry persistence and notification workflow are in `src/server/repositories/enquiries.ts`, `src/server/services/enquiries.ts`, and `src/server/services/quote-notifications.ts`, with Drizzle schemas in `src/db/schema/enquiries.ts`.
- Product and variant image binaries use the R2-compatible service; database records hold references/metadata. Inspect existing upload validation and URL conventions before altering image flows.
- Email delivery depends on environment configuration. A test of stored notification state is not proof of actual SMTP delivery.

### SEO and public content

- SEO helpers live in `src/lib/seo.ts`; pages provide localized metadata; sitemap and robots routes are `src/app/sitemap.ts` and `src/app/robots.ts`.
- The documented approach includes canonical URLs, hreflang only for available localized content, Open Graph, and appropriate noindex rules for internal search/filter combinations.
- Structured data must represent real verified content. Do not invent prices, stock/availability, ratings, reviews, product specifications, certifications, or business claims.
- There is a decision mismatch to re-check before SEO/domain changes: `src/config/site.ts` fixes the production origin to `www.qasralmabrook.com`, while `docs/deployment.md` describes the final canonical host as unresolved. Treat neither old documentation nor the current default as approval to change production routing; verify the current user/deployment requirement.

### Project documentation to consult

The project documentation pack is indexed by [README.md](README.md). For a real implementation task, read the relevant parts of:

- [docs/product.md](docs/product.md), [docs/tech.md](docs/tech.md), [docs/architecture.md](docs/architecture.md)
- [docs/patterns.md](docs/patterns.md), [docs/security.md](docs/security.md), [docs/database.md](docs/database.md)
- [docs/seo.md](docs/seo.md), [docs/development.md](docs/development.md), [docs/deployment.md](docs/deployment.md)
- The relevant requirements/design/tasks under `specs/qasr-al-mabrook/`

`docs/project-state.md` and `DEPLOYMENT-SEO-HANDOFF.md` contain dated or stale state snapshots. In particular, the project-state resume instruction still says to continue at TASK-700, and the deployment handoff refers to a different branch/upstream snapshot. Do not treat either as the present branch, present task, or current completion status without re-verification.

## Development and validation conventions

### Coding workflow

1. Inspect current status/diff and relevant source before proposing edits.
2. Trace the existing pattern through UI, server boundary, service, repository, schema, and tests as applicable.
3. Make the smallest complete change; preserve unrelated behavior and user work.
4. Add focused tests for the actual boundary/behavior, not only a mock or proxy of it.
5. Review the final diff and run targeted checks. Report commands and actual outcomes; do not claim unrun checks passed.
6. Update directly related documentation when an architectural or behavioral decision changes.

**Next.js compatibility:** Before changing Next.js code, resolve the installed `next` package from the relevant workspace and read the applicable guide in `node_modules/next/dist/docs/`. This repository's `AGENTS.md` warns that this Next version has breaking changes; follow the installed docs, not remembered APIs.

### Validation commands verified in `package.json`

```powershell
npm test
npm run typecheck
npm run lint
npm run format:check
npm run build
npm run db:migration:check
```

The test script uses `tsx --require ./tests/setup.ts --test tests/*.test.ts`; `tests/setup.ts` loads `.env.local`. For a focused test, inspect the script and use its same runner/setup with the specific test file. `npm run lint` and `npm run format:check` cover the repository; use targeted ESLint/Prettier commands for changed files when appropriate, then consider broader checks if the change warrants them.

The enquiry database integration test is opt-in (`ENQUIRY_DB_INTEGRATION=run`) and contains a project-target guard. Do not set the flag, reveal the guarded target, or connect to a database unless the user explicitly authorizes that exact test and target. Inspect the current test, environment destination safely, and cleanup logic first; a skipped test is not a successful integration test.

## Git, branches, and worktrees

### Safe inspection and change management

Before any work, re-check rather than trust the snapshot below:

```powershell
git status --short --untracked-files=all
git branch --show-current
git log -1 --format="%H %s"
git branch -vv
git remote -v
git worktree list
git diff
git diff --cached
git diff --check
```

- Treat every pre-existing modification and untracked file as user work. Never overwrite, stage, or revert it unless explicitly requested.
- Keep each task's changes scoped. Before staging, inspect both staged and unstaged diffs; stage explicit paths only and confirm no unrelated path is staged.
- Do not use destructive Git commands (including reset, clean, stash, rebase, or cherry-pick) without explicit authorization. Do not switch branches or manipulate worktrees unless requested.
- Do not commit, push, merge, deploy, or create a PR unless the user explicitly requests that exact action. A request to implement code is not permission to commit it.
- If another worktree exists, inspect its own branch and status before touching it. Worktrees share repository objects but have separate working files and may contain unrelated active work.

### Current Git/worktree snapshot

Verified **2026-12-02** on branch `main`, at `cc35661b8a62763471d8583952c762b0589600d3`, with `origin/main` at the same commit before this documentation update:

- Latest commits:
  - `cc35661b8a62763471d8583952c762b0589600d3` — `fix(security): harden smtp framing, rate limiting, status validation, and delete error responses`
  - `21de53ca2c9ea06585a8389082a5dc396aa1e2da` — `feat(seo): add vaultex safety shoes content and sitemap fallbacks`
  - `03b15030a12db396eb8b91ca89312ad00217e6c4` — `chore(deps): upgrade next to 16.4.6`
  - `35941bbb3e61bfb63e065c12ea1ced4fdd3c9c92` — `feat(admin): add enquiry deletion`
- The remote `origin` points to `adnanyk-98/Qasr_Al_Mabrook`; `origin/main` matched local `HEAD` before this documentation update.
- The Vaultex SEO feature and Next.js security dependency upgrade are committed on this HEAD.
- Before the documentation update, the only remaining working-tree entries were:
  - Modified: `AGENTS.md` (a valid heading-level edit to the Next.js guidance; preserved in the documentation commit).
  - Untracked: `COPILOT_CONTEXT.md` (this handoff document; being added in the documentation commit).
- The expected post-commit state is a clean working tree on `main`, with `origin/main` updated to the documentation commit. Verify this after the push rather than assuming it.
- The index was empty before staging. Re-check status and staged paths before future changes.

## Features and open items: evidence and age

### Recently completed and evidenced at the snapshot

- Admin enquiry deletion was committed in `35941bbb3e61bfb63e065c12ea1ced4fdd3c9c92`; its implementation and tests are described above. Re-run checks before relying on historical validation.
- The Next.js security upgrade was committed in `03b15030a12db396eb8b91ca89312ad00217e6c4`: `package.json` and `package-lock.json` pin Next.js **16.4.6**, and `next.config.ts` sets `experimental.agentUpgrade: "security"`. The installed version was verified as 16.4.6. `npm run typecheck`, targeted ESLint on `next.config.ts`, Prettier checks for `package.json` and `next.config.ts`, and the focused Vaultex/catalogue test command passed after the upgrade.
- Vaultex safety-shoes SEO changes were committed in `21de53ca2c9ea06585a8389082a5dc396aa1e2da`. They add bilingual catalogue and safety content, curated gallery alt-text precedence, guarded category fallback, localized sitemap helpers/date fallback, and focused regression tests. The focused Vaultex/catalogue tests passed (17/17), as did `npm run typecheck` and targeted ESLint for the feature and upgrade config.
- Security and validation fixes were committed in `cc35661b8a62763471d8583952c762b0589600d3`: SMTP DATA line endings and dot-stuffing, bounded/pruned in-memory rate limiting with validated forwarding-chain keys, runtime quote-status/UUID validation, and generic error responses for admin deletion failures. The four focused test files passed together (12/12), `npm run typecheck` passed, and `git diff --check` passed before the commit. Targeted ESLint passed. Prettier checks on the admin delete routes and rate-limit callers reported existing formatting differences; those unrelated hunks were preserved.
- **Build status:** `npm run build` was not run after the Next.js upgrade. The sitemap route queries the database and was previously classified as statically prerendered; do not run a build under a no-database constraint unless its database target and behavior are made safe and explicitly authorized. Do not claim a post-upgrade production build passed.

The repository also contains public English/Arabic catalogue, search/filter, product/category routes, admin catalogue/content/enquiry areas, translation support, and SEO metadata/sitemap/robots code. Confirm any specific behavior in current source before making a prompt depend on it.

### Documented limitations requiring re-check

- `docs/deployment.md` says provider-specific production deployment and other external setup remain unfinalized. Verify with current operational evidence before treating this as current.
- `KNOWN-ISSUES.md` is labeled as an audit from **2026-08-22**. It records pending keyboard-only accessibility review, missing catalogue image alt text, unverified SMTP delivery, image optimization recommendations, deep admin edit UX, and helper-script lint issues. These are **historical documented findings**, not independently verified current defects.
- `docs/project-state.md` records partial TASK-302 authorization validation and data/translation limitations, but its resume instruction is stale relative to later commits. Re-check live code and current task state before repeating any of these as current issues.
- No production/shared database state was inspected for this context document.

## Safety rules for all future work

- Never overwrite unrelated uncommitted work.
- Never use destructive Git commands without explicit authorization.
- Never commit, push, merge, deploy, or create a PR unless explicitly requested.
- Never run migrations, seeds, resets, or destructive database operations without explicit authorization for the target and operation.
- Never access production/shared databases for testing without explicit authorization.
- Never expose credentials, API keys, tokens, connection strings, customer data, or environment secrets.
- Do not invent application functionality, certifications, product specifications, or business claims.
- Prefer focused changes and targeted tests.
- Preserve existing functionality unless the requested change requires otherwise.
- Follow `AGENTS.md` and the relevant project specs; do not change instruction files unless specifically authorized.

## When this context may be outdated

The stack, file map, feature locations, constraints, commit, branch, remote, dirty-file list, sibling worktrees, deployment status, known issues, and prior validation can all change. Before acting:

1. Check the current source tree, `package.json`, project instructions, relevant specs, and installed framework documentation.
2. Re-check Git branch, remotes, HEAD, full working-tree status, staged diff, and worktrees.
3. Verify feature completion from code/tests and recent history rather than this document's claims.
4. Re-verify database target and authorization if a database operation is explicitly approved. This document contains no approved live database destination.

Update this file after a major architectural change, significant completed feature, stack/auth/database/migration change, or change in development workflow. Keep stable architecture/product knowledge separate from dated operational snapshots; date every refreshed snapshot and record the commit used. Never silently refresh or present old Git/database/deployment state as current.
