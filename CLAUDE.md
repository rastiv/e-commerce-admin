# CLAUDE.md

Shopdesk, an e-commerce admin panel, being refactored from a React app on top of JSON Server into a full-stack app on Cloudflare. It is a public demo with two goals: show how an e-commerce admin panel works, and show how authentication with role-based access control (RBAC) is done properly.

**Status:** stage 3 is done, and stage 4 (catalog) is in progress, with products next. Stage 2 is done except its trial deploy, which the owner postponed. Update the checkboxes under [Stages](#stages) as work lands.

Items marked _(proposed)_ are suggestions the owner has not explicitly confirmed. Confirm them before building on them, then remove the mark.

## Current state

- `client/`: React 19, Vite 8, TypeScript 6, Tailwind 4, shadcn/ui on Base UI (`@base-ui/react`, since stage 3), TanStack Router, Query and Table, react-hook-form with Zod 4, i18next. Tests with Vitest. The theme switch morphs its sun and moon icon with [morphico](https://morphico.rastiv.dev), the owner's own icon library. The languages list is reordered with [Pragmatic drag and drop](https://atlassian.design/components/pragmatic-drag-and-drop) (`@atlaskit/pragmatic-drag-and-drop` and its `-hitbox`), which loads only with that page.
- `server/`: the new API, a Hono 5 Worker with a local D1 database through Drizzle. So far it has the `users`, `sessions`, `customers`, `brands`, `languages`, `categories` and `category_translations` tables, `GET /api/health`, the demo sign-in, logout and `/me` under `/api/auth` with the permission middleware, and the users, profile, customers, brands, categories and languages routes.
- `shared/`: the roles and permissions, and the country and language codes, imported by the client and the server.
- Working: the landing page with one sign-in button per role, profile, users, customers, brands, and the catalog's languages and categories, all in English and Bulgarian. All of them run on the new API.
- Placeholders: products, orders, discounts, and the dashboard cards.

Known problems:

- The old JSON Server backend, `legacy-server/db.json`, once held customer passwords in plain text, and they stay in the git history of this public repository. The file is gone, and the new schema has no customer passwords, as customers do not sign in here.
- Two client dependencies are a major version behind on purpose. TypeScript stays on 6.x until typescript-eslint supports 7 (see [Open questions](#open-questions)). `@types/node` stays on 24 to match the oldest Node version in `engines`.

### Commands (today)

Node 22.22.2 or later, 24.15 or later, or 26 or later, as set in `engines` in the root, `client/` and `server/`. jsdom 31 sets the floor.

The repository is a pnpm workspace with three packages: `client`, `server` and `shared`. `packageManager` in the root `package.json` pins pnpm 12.31.0. Any recent pnpm switches to that version on its own. There is one lockfile, `pnpm-lock.yaml`, in the root. Do not add `package-lock.json` files or run npm in the packages.

Run `pnpm install` once in the root. Before the first `pnpm dev`, and after each new migration, run `pnpm run db:migrate` in `server/`. `pnpm run db:seed` there fills the local database with the demo data, replacing all users, customers, brands and sessions. `pnpm run restore` there runs the nightly restore at once, on the Worker that `pnpm dev` started. Then `pnpm dev` in the root starts the Worker and the app, with each line prefixed by its package:

```text
server   Worker on http://localhost:8787
client   app on http://localhost:3000
```

`pnpm dev` in one package starts only that package. In the root, `pnpm test`, `pnpm run typecheck`, `pnpm run lint` and `pnpm run check` run in every package that has the script, and `pnpm run build` builds the client.

The app calls the new API through `/api` (`client/src/lib/api-client.ts`), which the Vite dev server proxies to the Worker. So the browser sees one origin, as in production. The client has no environment variables.

In `server/`: `pnpm test`, `pnpm run typecheck`, `pnpm run lint`, `pnpm run check`, as in the client. `pnpm run types` generates `worker-configuration.d.ts` with the runtime types and `Env` from `wrangler.jsonc`. The file is not committed, and `pnpm run typecheck` runs it first. The schema is in `src/db/schema.ts`: after a change, `pnpm run db:generate` writes the next migration to `migrations/`, and `pnpm run db:migrate` applies it to the local D1. Name a migration with `pnpm run db:generate --name <what_it_does>`. The tests use `@cloudflare/vitest-plugin`, the successor of `@cloudflare/vitest-pool-workers`, and run inside workerd, the Workers runtime. `test/apply-migrations.ts` empties the database before each test and applies the migrations again, so tests do not see each other's writes. `test/helpers.ts` creates users with real password hashes, signs in and returns the session cookie, so a test can call a protected route as any role. `test/permissions.test.ts` checks every role against every permission through a test app with one route per permission, and `test/route-matrix.test.ts` checks every role against every real route. The API is in `src/app.ts`. `src/index.ts`, the Worker's entry file, exports only the `fetch` and `scheduled` handlers, because Workers treat each named export there as an entry point.

The demo data is in `seed/`: `seed/users.ts`, `seed/brands.ts`, `seed/languages.ts` and `seed/categories.ts`, fixed lists, and `seed/customers.ts`, which generates 150 customers from lists of names, cities and streets. A fixed seed drives its random choices (mulberry32, as `Math.random` cannot be seeded), so every run gives the same data, and each full name appears once. `scripts/seed.ts` turns it into SQL in `.wrangler/seed.sql`, which `pnpm run db:seed` applies with `wrangler d1 execute`. The script runs in Node, which strips the TypeScript types itself, so its imports name their `.ts` files (`allowImportingTsExtensions` in `tsconfig.node.json`), and it cannot import Worker code that leaves the extension out, except a file with no imports, such as `src/restore/statements.ts` and `src/lib/search.ts`, which gives the text of a search column to the API, the seed script and the tests. The SQL it writes fills the `seed_` copies and then runs the same restore statements as the cron. It hashes the passwords with `node:crypto`, in the same format as `src/auth/password.ts`, and `test/password.test.ts` checks a hash made in Node. `test/seed.test.ts` checks the data: one active demo account per role, unique `example.com` emails and names, the same customers on every run, every customer, brand and category passing the API's rules, one default language, every category translated into the default language and only into languages that exist, and categories in two levels with each parent listed before its subcategories, and each level numbered from 0. The INSERT statements hold at most 50 rows each. `test/restore.test.ts` checks that each `seed_` copy has the columns of its table, and runs the restore with the real demo data. `pnpm dev` starts wrangler with `--test-scheduled`, which opens `/cdn-cgi/handler/scheduled` on port 8787 so `pnpm run restore` can call the cron handler. `pnpm dev` first creates `client/dist` if it is missing, because `wrangler dev` stops without its assets folder.

In `shared/`: `pnpm test` (Vitest in Node), `pnpm run typecheck`, `pnpm run lint`, `pnpm run check`. A package that imports it lists `"shopdesk-shared": "workspace:*"` in its dependencies.

pnpm 12 reads its settings from `pnpm-workspace.yaml`, not from `.npmrc` or a `pnpm` field in `package.json`. What is set there:

- `catalog`: the versions of the tools that several packages use (TypeScript, ESLint, Prettier, Vitest, `@types/node`, `@tanstack/eslint-config`). A `package.json` refers to them with `"catalog:"`, so the versions move together. Change a shared tool's version there, not in a package.
- `allowBuilds`: install scripts of dependencies run only when listed as `true`, and an install fails on one that is not listed (`strictDepBuilds`). `esbuild` and `workerd` are set to `false`: their scripts only check the binaries, which come from the platform packages, and everything runs without them. When an install fails on a new package, read what its script does before you allow it.
- `overrides`: lifts the esbuild that drizzle-kit 0.31 pulls in through `@esbuild-kit` from 0.18 to 0.25, so `pnpm audit` stays clean. The advisory, GHSA-67mh-4wv8-2f99, concerns esbuild's dev server, which drizzle-kit never starts. Remove the override when a stable drizzle-kit no longer depends on `@esbuild-kit`.
- `minimumReleaseAgeExclude`: pnpm installs only versions published at least a day ago (`minimumReleaseAge`, on by default), which keeps out most malicious releases, as they are usually found and pulled within hours. It checks the lockfile against that too. A version newer than a day that an install needs is added to this list. Remove the entries once they are a day old.
- `permissions`: agent skills, `SKILL.md` files that some packages ship for AI assistants and that pnpm links into `.claude/skills` once approved. The TanStack ones are denied, because their text would steer the assistant and change with each update. When an install lists a new package as awaiting approval, deny it the same way (`pnpm approve --capability=skills '!<package>'`) unless the owner decides otherwise. `pnpm permissions check` passes when nothing is pending.

In `client/`: `pnpm run build` (runs `pnpm run typecheck` first), `pnpm run lint`, `pnpm test`. TypeScript has two configs: `tsconfig.json` for browser code in `src/`, and `tsconfig.node.json` for config files that run in Node, so Node types never leak into browser code. `eslint.config.js` lists both, so add any new tsconfig there too. Tests use Vitest, configured in `vite.config.ts`, and sit next to the code as `*.test.ts(x)`. They run in jsdom and in the `Europe/Sofia` time zone, east of Greenwich, so date bugs that go through UTC show up. `src/test/setup.ts` cleans up the DOM after each test and stubs browser APIs that jsdom lacks, such as `matchMedia`. Tables register their TanStack Table features and the typed column `meta` once, in `src/lib/table-features.ts`. No route has a search schema (`validateSearch`): `DataTable` navigates with `to` as any path, so its search would have to fit every route's schema and stops compiling. A screen reads the search it needs with `useSearch({ strict: false })` and checks it, as `/categories/create` does with `parentId`. `pnpm run check` rewrites files with Prettier and ESLint.

The build puts the libraries loaded at startup in two chunks, `react` and `vendor`, apart from the app code (`codeSplitting` in `vite.config.ts`). A change to the app code then leaves the library chunks, and the browser's cached copies of them, unchanged. The groups use the `$initial` tag, so a library that loads later with a page, such as zod or react-hook-form, stays in its lazy chunk. If Vite warns again about a chunk over 500 kB, find its contents before you split it further, and do not raise `chunkSizeWarningLimit`.

Replace this section when stage 2 changes the setup.

## Decisions

- **Name:** Shopdesk. The GitHub repository, the Worker, the D1 database and the packages (`shopdesk`, `shopdesk-client`, `shopdesk-server`, `shopdesk-shared`) carry it, and so do the logo, the page title and the web app manifest.
- **Logo and color:** an S drawn as three rows of a table, white on an orange tile (`#ea580c`), next to the name written "shop" plus "desk" in orange (`client/src/components/common/logo.tsx`). The theme stays neutral, and orange is its one accent: `--brand` in `client/src/styles.css`, used as `text-brand` or `bg-brand`, lighter in the dark theme so text in it stays readable. The icons in `client/public` are drawn from the same shape: `favicon.svg`, and `favicon.ico`, `logo192.png` and `logo512.png`, which were drawn with System.Drawing on Windows.
- **Hosting:** Cloudflare, free plan, on a subdomain of the owner's domain.
- **Local first:** everything must run locally before anything is deployed.
- **Backend:** Hono replaces JSON Server.
- **Database:** Cloudflare D1 (SQLite).
- **Files:** Cloudflare R2 for images and other uploads.
- **Frontend:** keep the existing app and upgrade its dependencies. No redesign.
- **UI primitives:** Base UI, since stage 3, in place of Radix UI. Radix is still maintained, but shadcn/ui has made Base UI its default since July 2026, and Base UI releases about once a month. Add no Radix packages. `client/components.json` names the `base-vega` style, so the shadcn CLI adds Base UI components, but in that style's classes: adapt them to the app's look, and keep the translated hidden texts in `components/ui`.
- **Users:** one seeded demo account for each of the 4 roles (administrator, manager, employee, guest), plus 4 ordinary users that visitors may edit or delete. Names are made up and emails use `example.com`.
- **Sign-in:** there is no login form. A landing page presents the demo and has one button per role, which signs the visitor in as that role's demo account with a real server session. "Change role" in the header ends the session and returns to the landing page. Users keep their passwords, which the users screens set and change as a real admin panel would, but no one signs in with them.
- **Data:** a large, realistic seeded data set.
- **Shop:** the demo shop sells sports shoes and clothing. Its brands are made up, with `example.com` websites, so the demo shows no invented products or prices under a real company's name.
- **Public demo:** visitors can change data. A cron job restores the initial state.
- **Languages:** English (default) and Bulgarian, supported from the start, in the interface and in the catalog content. The interface's languages are fixed, in the client's translation files. The catalog's languages are data, in the `languages` table, which the Languages page will manage: a language added there translates the catalog, and the interface shows it in English until it gets files of its own.
- **Releases:** no elaborate deploy process before 1.0.0. After that, CI/CD through GitHub, triggered by a tag.

## Target architecture

- **One Worker** serves both the API under `/api/*` and the built React app as static assets, on one origin, so there is no CORS. `server/wrangler.jsonc` sets `not_found_handling = "single-page-application"` and `run_worker_first = ["/api/*"]` ([docs](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/)).
- **Local development** runs the Worker with `wrangler dev`, which simulates D1 and R2, and the Vite dev server proxies `/api` to it. No Cloudflare account is needed. The client and the server stay separate packages, each with its own tests.
- **Runtime:** production runs on the Workers runtime, not Node.js. Node is only for tooling. Check that a library works on Workers before adding it.
- **Hono 5.** In Hono 5 the Workers adapter, for helpers such as `getConnInfo`, is the separate package `@hono/cloudflare-workers`. A plain `export default app` needs no adapter.
- **Drizzle 0.45**, the stable line, for the schema, queries and migrations. drizzle-kit writes SQL migration files, which Wrangler applies. Drizzle 1.0 has been a release candidate since April 2026: move to it once it is stable.
- **Timestamps** are ISO 8601 text in the `toISOString()` format, filled in by the database. That text sorts in time order, and the API sends it as it is.
- **Shared code:** `shared/` is the workspace package `shopdesk-shared`, which both the client and the API import. It is TypeScript source with no build step: Vite and Wrangler compile it with the code that imports it, and each package's `tsc` checks it with its own settings. Each module is listed under `exports` in `shared/package.json`, so far `./roles`, `./countries` and `./languages`. Code there must run in the browser and in Workers, so its tsconfig has no DOM or Node types. Zod schemas and API types are to follow _(proposed)_.

Proposed layout:

```text
client/          React app
server/          Hono Worker: routes, middleware, db schema, migrations, seed, cron
shared/          zod schemas, roles, permissions, API types
```

### Free plan limits that shape the design

Checked in December 2026. Check again before relying on them.

| Resource | Limit | Consequence |
| --- | --- | --- |
| Worker CPU | 10 ms per request **and per cron run** | Password hashing and the restore job need care |
| Worker requests | 100,000 per day | Static assets are free and do not count |
| D1 queries | 50 per Worker invocation | Avoid N+1 queries, use `batch()` |
| D1 bound parameters | 100 per query | Split up multi-row inserts |
| D1 writes | 100,000 rows per day | Indexed columns and deletes count too, which caps the seed size |
| D1 reads | 5 million rows per day | Index filtered and sorted columns, always paginate |
| D1 size | 500 MB per database | Plenty |
| R2 | 10 GB, 1M class A and 10M class B operations per month | Usage above this is billed, so limit uploads |

Sources: [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [R2 pricing](https://developers.cloudflare.com/r2/pricing/).

## Authentication and RBAC

- **The server enforces permissions.** Every API route except the demo sign-in, logout and health declares what it needs, with `requirePermission(permission)` or, for any signed-in user, `requireAuth` from `server/src/auth/middleware.ts`. The user is then `c.get('user')`. Hiding a button in the UI is only a convenience.
- `server/test/route-matrix.test.ts` lists every route with what it needs, and checks each role against each route: 401 without a session, 403 `forbidden` exactly when the role lacks the permission. It reads the routes from Hono (`app.routes`), so a new route that is not added to the list fails the test, and so does a listed route that is gone.
- The roles, the permissions and the role to permission mapping are defined once, in `shared/src/roles.ts`. The client imports them through `client/src/lib/roles.ts`, the server from `shopdesk-shared/roles`. For a role that comes in as text, use `permissionsFor(role)` or `hasPermission(role, permission)`: an unknown role has no permissions.
- Derive permissions from the role on the server, on every request, so a role change applies at once. Never accept a permission list from the client. The `users` table stores only the role, and the database accepts only the 4 roles.
- Routes so far:
  - `POST /api/auth/demo` (`{ role }` as JSON, answers `{ user }` and sets the cookie) signs in as the active demo account of the role and ends the session the browser had. `POST /api/auth/logout` (always 204) and `GET /api/auth/me`. There is no password login.
  - `/api/users`: list (`page`, `limit` up to 100, `sort`, `order`, `q` over the name and email, `role`, answers `{ data, total }`), get, create, `PATCH`, `PUT /:id/password` and delete, each with its `*_user` permission.
  - `/api/profile`: `PATCH` for the signed-in user's own details, and `PUT /password`, which needs the current password. Any role. The role and status cannot change there.
- `/api/customers`: list (`page`, `limit`, `sort`, `order`, `q` over the name, email and city, `gender`, answers `{ data, total }`), get, create, `PATCH` and delete, each with its `*_customer` permission. Customers have no password.
- `/api/brands`: list (`page`, `limit`, `sort`, `order`, `q` over the name and website, answers `{ data, total }`), get, create, `PATCH` and delete, each with its `*_brand` permission. A name is unique whatever its case (an index on `name COLLATE NOCASE`, which folds only ASCII letters), and the list sorts names the same way. The website must be an `http` or `https` link.
- `/api/categories`: list (`page`, `limit`, `sort` by `id`, `position`, `name`, `createdAt` or `updatedAt`, `order`, `lang`, `q` over the name, `parentId` as `none` for the main categories or the id of one for its subcategories, answers `{ data, total }`), get, create, `PATCH` and delete, each with its `*_category` permission. A list item has `name` and `description` in the language `lang` names, each falling back to the default language where it has no value, and its `position`, `parent` (`id`, `name`), `childCount`, and `missingLanguages`, the codes of the active languages it has no translation in, in their order, so the list can mark them for a role that may not read the languages. Without `lang`, or with a language that has no translations, the list is in the default language. It searches and sorts by the name it shows, through the translation's `search` column. `GET /:id` also sends `translations`, all of them by language (`{ en: { name, description } }`), for the edit form. Create takes `{ parentId, translations }`, where the default language is required and every language must exist (400 `invalid_request` on `translations.<code>`). `PATCH` changes only the languages it sends, and `null` removes one, except the default. A name is unique under its parent in each language, whatever its case, which the API checks, as the translations table does not know the parent (409 `name_taken`). The parent must be a main category other than the category itself (400 `invalid_request` on `parentId`), and a category with subcategories cannot be moved under another or deleted (409 `has_children`). Each level has its own order, `position`, the same in every language: a new category goes last in its level, and so does one that moves to another parent. `POST /api/categories/:id/move` (`edit_category`) takes `{ beforeId }` or `{ afterId }`, another category of the same level (400 `invalid_request` on that field otherwise), as a level may be too long for the client to load or send whole. In one statement, the category takes its new place and only the categories between its old and its new place shift by one, so a move writes few rows, and a move to the place it has writes none. It answers 204. The positions of a level may have gaps, from deletes and moves to another parent: only their order counts. The queries give each joined column its own name, because D1 hands rows over by column name, so a second `name` column would overwrite the first.
- `/api/languages`: list (`page`, `limit`, `sort` by `position`, `code`, `name`, `createdAt` or `updatedAt`, `order`, `active` as `true` or `false`, answers `{ data, total }`), get, create, `PATCH` and delete by code (`/api/languages/bg`), each with its `*_language` permission. Each language comes with its `translationCount`. A code must be in `LANGUAGE_CODES` (`shared/src/languages.ts`, ISO 639-1), and cannot change once added (409 `code_taken` for one that is there). A new language goes after the last one unless it gets a `position`, and is never the default. `PUT /api/languages/order` takes every language's code in the new order (`{ codes }`), sets the positions in one statement, writing only the languages that move, and answers with the list. `PATCH` takes `name`, `isActive`, `position` and `isDefault: true`: the default changes only by making another language the default, which must be active and have every category translated (409 `missing_translations`), and the swap is one transaction. The default language cannot be deactivated or deleted (409 `default_language`), and a language with translations cannot be deleted (409 `has_translations`): deactivate it instead.
- Request bodies are checked with zod (`server/src/users/fields.ts`, `server/src/customers/fields.ts`, `server/src/brands/fields.ts`, `server/src/categories/fields.ts`, with the shared rules in `server/src/lib/fields.ts`), and unknown keys, such as a permissions list, are dropped. The client checks the same rules in `client/src/schemas/`, so keep both in step until the schemas move to `shared/`.
- **Session:** a random 32-byte token in the `__Host-session` cookie: `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`. The `sessions` table stores only the token's SHA-256 hash, so a copy of the database cannot be used to sign in. A session ends after 7 days without use. Each use moves the end forward, but the row is written at most once a day, to save D1 writes. A session ends at once when its user is deactivated or deleted. Signing in removes the user's expired sessions, which matters as all visitors of a role share one demo account. Nothing sensitive goes in `localStorage`.
- **Passwords:** PBKDF2-SHA256 from Web Crypto, 100,000 iterations and a 16-byte salt, in `server/src/auth/password.ts`. The stored text names the algorithm and the iterations (`pbkdf2_sha256$100000$<salt>$<hash>`), so stronger settings can replace them later. Passwords are hashed when a user is created or a password is set, and checked only when the profile changes its own password, which needs the current one.
- **CSRF:** Hono's `csrf()` refuses form posts and body-less POSTs from other sites, judged by `Sec-Fetch-Site` or `Origin`. Other sites cannot send JSON requests at all, because the API sends no CORS headers.
- Errors are JSON with a stable code: 400 `invalid_request`, 401 `unauthorized` when not signed in, 403 `forbidden` when the permission is missing, 403 `demo_account`, 403 `own_account`, 400 `wrong_password`, 404 `not_found`, 409 `email_taken`, 409 `name_taken`, 409 `has_children`, 409 `code_taken`, 409 `default_language`, 409 `has_translations`, 409 `missing_translations`, 500 `internal_error`. A 400 `invalid_request` also lists the failing `fields`, and `has_translations` and `missing_translations` the `count` of translations or of untranslated items.
- Never return password hashes from the API. `toAuthUser()` in `server/src/auth/user.ts` lists the fields the API sends one by one, so a new column is not sent by accident.
- A page showing the role and permission matrix _(proposed)_.
- The 4 demo accounts (`isDefault`) keep their email, password, role and active status, and they cannot be deleted. The role buttons sign in as them, so otherwise one visitor could break a role for everyone until the next restore. Their name, address, phone and avatar may change. The API enforces this (403 `demo_account`), and the UI disables those fields and hides those actions.
- No one can delete their own account, deactivate it or change its role (403 `own_account`), so an administrator cannot lock themselves out by mistake.
- Setting a password signs that user out everywhere, except in the browser where they set their own. Deactivating a user ends their sessions.
- **In the client:** `client/src/context/auth-context.tsx` asks `GET /api/auth/me` on start, and shows a spinner until the answer comes. A 401 from any other route signs the user out in the app (`setUnauthorizedHandler` in `client/src/lib/api-client.ts`), and the protected layout opens the landing page. Signing in or out clears the query cache, so no data of the previous user stays visible. Signing in renders the new user at once (`flushSync`), because the protected layout reads the user from the router's context, which would otherwise still be empty when the landing page navigates. The landing page sends a signed-in visitor to the dashboard, so "Change role" is the way back to it, and signing out renders the empty user at once too. `auth-context.test.tsx` checks this with the real routes.

**Risk: password hashing.** A secure hash may not fit in 10 ms of CPU, and hosted Workers reportedly cap PBKDF2 at 100,000 iterations. Local runs do not enforce these limits: local workerd accepts more than 100,000 iterations, and 100,000 took about 26 ms of wall time on the owner's machine in December 2026, which suggests that one hash will not fit in 10 ms. With no password login, only creating a user, setting a password and changing the own password hash, so signing in is not affected. Measure on a deployed Worker right after stage 2. If it does not fit, bring the options to the owner (for example the paid plan or an external login provider). Do not quietly weaken the hash.

## Demo data and restore

- A deterministic seed script creates linked products, categories, brands, customers, discounts and orders covering about a year, so the dashboard looks alive _(proposed)_. The customers are done this way (`server/seed/customers.ts`). The 20 brands are a fixed list (`server/seed/brands.ts`), and so are the 2 languages (`server/seed/languages.ts`) and the 27 categories, 5 main ones and their subcategories, with 53 translations (`server/seed/categories.ts`), each level listed in the shop's order, which gives the positions. One subcategory, Pickleball, has no Bulgarian translation, to show the fallback.
- All personal data is fake. Use made-up names and `example.com` emails for users and customers. Do not use names of real people or of characters owned by others.
- A cron trigger restores the demo data every night at 00:05 UTC, just after D1's daily limits reset (`triggers` in `server/wrangler.jsonc`, `scheduled` in `server/src/restore/restore.ts`).
- The restore runs inside SQL. `seed_users`, `seed_customers`, `seed_brands`, `seed_languages`, `seed_categories` and `seed_category_translations` hold a read-only copy of the demo data, with the same columns in the same order and no keys or indexes (`migrations/0004_create_seed_copies.sql` and `0006_create_seed_catalog_copies.sql`). The restore deletes the sessions and the visitors' rows, resets the ids, and copies the `seed_` tables back with `INSERT ... SELECT *`, all in one D1 `batch()`, which is a transaction. The statements are in `server/src/restore/statements.ts`. This keeps the work in D1 and out of the Worker's 10 ms.
- Everyone is signed out by the restore. The role buttons sign them in again.
- The restore does nothing when a `seed_` copy is empty, so a database that was never seeded is not wiped. It logs `restore` with `rowsWritten`, or `restore_skipped`.
- The `seed_` copies are not in the Drizzle schema. A migration that changes the columns of a restored table must change its `seed_` copy in the same way, and a new restored table needs a copy and an entry in `RESTORED_TABLES`.
- In production, load the copies once after the migrations: run `node scripts/seed.ts`, then `wrangler d1 execute DB --remote --file .wrangler/seed.sql`.
- During the restore, shift order dates relative to today so the charts never go stale _(proposed)_.
- One restore should use less than half of the daily write limit. Start with about 8,000 rows in total _(proposed)_. With 260 rows of demo data in December 2026, a restore over the demo data wrote 789 rows (`meta.rows_written`, which counts index updates too).
- The restore also removes visitor uploads from R2 and keeps the seed images. Store them under separate prefixes, such as `uploads/` and `seed/` _(proposed)_.
- Validate uploads on the server by size and type. Allow JPEG, PNG and WebP for images, and never SVG, which can carry scripts _(proposed)_.

## Internationalization

### Interface

- Every user-facing string goes through translations, with `en` and `bg` added in the same change. No hardcoded text in components.
- Use `react-i18next`, set up in `client/src/lib/i18n.ts`. Translations live in `client/src/locales/<language>/<namespace>.json`, one file per language and feature. `common` holds the strings shared across screens.
- Both languages are bundled with the app, not loaded over the network: there is no extra request and no flash of untranslated text.
- Keys are typed from the English files (`client/src/types/i18next.d.ts`), so a misspelled key is a type error. `i18n.test.ts` checks that every language has the same keys and no empty texts.
- The API returns stable error codes, and the client translates them: `useApiErrorMessage()` from `client/src/hooks/use-api-error-message.ts` turns an `ApiError` into a message from `apiErrors` in the `common` namespace. A new code that the UI shows gets its own key there, in `en` and `bg`. Other codes get `apiErrors.unknown`. An error that sends a `count`, such as `has_translations`, keeps it in `ApiError.count`, and its message uses plural keys (`has_translations_one`, `has_translations_other`).
- Zod messages are translation keys in the `common` namespace, written with `translationKey('validation.email')` so a misspelled key is a type error. `FormMessage` translates them, so an error on screen follows a change of language. A message that is not a key, such as a Zod default, is shown as it is.
- Route loaders give breadcrumbs a `labelKey`, not translated text: the router caches loader data, so text translated there would stay in the old language. A label from the data, such as a user's name, goes in `label` and is shown as it is.
- Namespaces so far: `common`, `auth` (the landing page), `dashboard`, `users` (users, profile, roles and permissions), `customers`, `brands`, `languages` and `categories`. `common` holds what several screens share: navigation, errors, validation, the table, form and dialog texts, the person fields such as email and phone, avatar names, and hidden texts for screen readers.
- Roles, permissions, avatars and genders are stored as ids, such as `view_users`, and shown with `useLabels()` from `client/src/hooks/use-labels.ts`. Each permission has its own text, because the Bulgarian wording differs between "view" (plural) and "add" (singular). `i18n.test.ts` checks that every id in `roles.ts` and in the avatars has a label. Counts use i18next plural keys (`items_one`, `items_other`).
- Countries are stored as ISO 3166-1 codes, listed in `shared/src/countries.ts`, so the API accepts only those. Their names come from `Intl.DisplayNames` in the active language, so they need no translation files, and the country list is sorted with `Intl.Collator`. The generated shadcn/ui components in `components/ui` also translate their hidden texts, such as "Close": keep that if one is added again with the shadcn CLI.
- Format dates, numbers and currency with `useFormat()` from `client/src/hooks/use-format.ts`, built on `Intl` in `client/src/lib/format.ts`. Format when rendering. Do not format in a query function or a loader, because their results are cached and would stay in the old language. The API sends timestamps as ISO 8601 strings, and the types say so. English uses the `en-GB` locale (day first, 24-hour time, weeks from Monday). Dates show in the medium style, such as `25 Dec 2026, 23:14` and `25.12.2026 г., 23:14`. Money is in euros (`CURRENCY`). A count in a translation uses `{{count, number}}`.
- The date picker (`components/ui/calendar.tsx`) takes its react-day-picker locale from the active language: `enGB` or `bg`. That locale also translates its hidden texts.
- A first-time visitor gets Bulgarian if the browser prefers it, otherwise English. Only a language the user picks is saved (`localStorage` key `language`). A detected one is not saved, so the app follows the browser until the user makes a choice. Change the language with `setLanguage`, not `i18n.changeLanguage`, or the choice is not saved.
- The language switcher sits in the header and on the landing page. Languages are named in themselves (English, Български), and those names are not translated.

### Catalog content

- Products and categories have a name and a description in each catalog language, English and Bulgarian so far. Brands, customers and orders are not translated.
- Store them in a translations table per translatable item, with one row per language: `category_translations` (`category_id`, `language`, `name`, `description`, `search`), and later `product_translations` in the same way. A real foreign key points to the item, with `ON DELETE CASCADE`, and another to `languages`, so a language with translations cannot be deleted. A new language is a row in `languages`, with no migration. This replaced column pairs (`name_en`, `name_bg`), which needed a migration and a change to every query for each new language. One generic `translations` table for all items (`entity_type`, `entity_id`) was turned down: the database cannot check its `entity_id`, so translations would outlive their items, and a join that forgets the `entity_type` gives one item another's name without any error. A view over the per-item tables can give one place to see what is missing a translation, if a page needs it.
- `languages` holds a code (BCP 47, such as `en`), the name in itself, `is_default`, `is_active` and `position`. At most one language is the default (a partial unique index), and the API keeps one.
- The default language's name is required. Where a value is missing in a language, show the default language's.
- Edit forms show all the active languages. Lists show, sort and search in the active language.
- SQLite's `LIKE` and `lower()` ignore case only for ASCII, and D1 cannot load ICU or define functions, so "Обувки" and "обувки" do not match. Each translation stores its name in lower case, from JavaScript's `toLowerCase()` (`toSearch` in `server/src/lib/search.ts`), filled in by the API and the seed script, and the API lowercases the search term. Do not strip accents with NFD, which would turn "й" into "и". The users and customers searches have the same limit for now, and get the column in the same step as the catalog.
- Order items keep a copy of the product name in every language it has, so old orders survive product changes _(proposed)_.
- The seed script writes real text in English and Bulgarian.
- Categories have a manual order in each level (`position`), the same in every language, which the tree shows. The search still matches the name in the active language.
- Categories form a tree of two levels: main categories, such as Shoes, and their subcategories, such as Running. A subcategory cannot have its own. Who the product is for, such as men or women, is a product field, not a level of the tree.
- A category that has subcategories cannot be deleted (409), and later neither can one with products. Nothing is lost by accident, and a visitor of the public demo cannot wipe half of the catalog with one click.

## Stages

Each stage ends with a working app, a passing build, and an updated README and CLAUDE.md.

### 1. Foundation

Do the steps in this order, each in its own branch and pull request (branch names in brackets). The test runner comes before the upgrades, so the upgrades have a safety net. After each upgrade, check build, lint, tests, and login, users, customers and brands by hand.

- [x] Stop tracking `client/.tanstack/` and ignore it (`chore/ignore-tanstack-tmp`)
- [x] Use LF line endings everywhere with `.gitattributes`. On Windows git checks files out with CRLF, while Prettier and the router generator write LF (`chore/line-endings`)
- [x] Fix the build errors, and run `tsc` before `vite build` (`bugfix/build-errors`)
- [x] Remove the dead `мб-4` class, typed in Cyrillic, from 7 form headings. The container's `gap-4` already spaces them, so the look does not change (`bugfix/heading-margin`)
- [x] Fix the lint crash by upgrading `@tanstack/eslint-config` and ESLint (`bugfix/lint-crash`)
- [x] Format everything with Prettier, and turn off `no-shadow` for the generated shadcn/ui components, so lint has no warnings and `npm run check` changes nothing (`chore/format`)
- [x] Get the test runner working with first tests, for the role permission matrix and the date helpers (`test/vitest-setup`)
- [x] Upgrade client dependencies, one major version per step (latest versions as of December 2026):
  - [x] Minor and patch versions, then `npm audit` (`chore/deps-minor`)
  - [x] Vite 8 with its plugins, and Vitest 5 (`chore/vite-8`)
  - [x] jsdom 31, the test environment (`chore/jsdom-31`)
  - [x] Remove `web-vitals` and `src/reportWebVitals.ts`: nothing imports them (`chore/remove-web-vitals`)
  - [x] Replace the Tailwind 3 plugin `tailwindcss-animate` with `tw-animate-css`, as shadcn/ui now recommends (`chore/tw-animate-css`)
  - [x] TanStack Table 9, used in 10 files (`chore/react-table-9`)
  - [x] Zod 4 with `@hookform/resolvers` 7, before i18n because Zod 4 changes how error messages are set (`chore/zod-4`)
  - [x] lucide-react 1.x (`chore/lucide-1`)
  - [x] react-day-picker 10 (`chore/day-picker-10`)
  - [x] TypeScript, last. Reached 6.0.3, not 7: typescript-eslint does not support 7 yet, so 7 moved to [Open questions](#open-questions). The Cloudflare tooling showed no TypeScript problem. The code already passes `tsc` 7.1.2 (`chore/typescript-7`)
- [x] Set up i18n and move the existing screens to `en` and `bg`:
  - [x] i18next and react-i18next, language switcher in the header, remember the choice (`feature/i18n-setup`)
  - [x] Layout, sidebar, header, login, not found and unauthorized, plus the dashboard and the placeholder pages. The login form now only requires a value (`feature/i18n-shell`)
  - [x] Users and profile, with zod messages as translation keys, plus the shared table, form and dialog components (`feature/i18n-users`)
  - [x] Customers (`feature/i18n-customers`)
  - [x] Brands (`feature/i18n-brands`)
  - [x] `Intl` helpers for dates, numbers and currency, and the Bulgarian date picker locale (`feature/i18n-formatting`)
- [x] Split the library code out of the main chunk, which grew past 500 kB with i18n and makes Vite warn. Browsers then keep the libraries cached when only the app code changes. Do not just raise `chunkSizeWarningLimit`, which hides the warning without fixing it. The startup code is now `react` 213 kB, `vendor` 284 kB and the app 39 kB, minified. The total stayed at 537 kB (`chore/bundle-split`)
- [x] Update the README and CLAUDE.md (`doc/stage-1-done`)

### 2. Backend, login and RBAC (local)

- [x] Hono Worker with local D1, first schema and migrations. JSON Server moved to `legacy-server/`, and the Vite dev server proxies `/api` to the Worker (`feature/hono-worker`)
- [x] Move from npm to a pnpm workspace: one lockfile, one `pnpm install` and `pnpm dev` for all three packages, shared tool versions in a catalog (`chore/pnpm-workspace`)
- [x] Login, logout and session, and the permission middleware, on the server with tests for every role against every permission. The roles and permissions moved to `shared/` (`feature/auth-session`)
- [x] Seed script with the demo users: `pnpm run db:seed` writes the 4 demo accounts and 4 ordinary users to the local D1 (`feature/seed-users`)
- [x] Users and profile on the new API, and the client's login with them: the session cookie replaces the token in `localStorage`, and `GET /api/auth/me` tells the client who is signed in. Demo accounts and your own account are protected. JSON Server's routes are open until customers and brands move (`feature/users-api`)
- [x] Customers on the new API, with 150 generated demo customers. Customers have no password, so the password fields, the "Change password" action and dialog are gone, and so are the customers in `legacy-server/db.json` (`feature/customers-api`)
- [x] Brands on the new API, with 20 made-up brands of sports shoes and clothing. With that, nothing in the app uses JSON Server any more (`feature/brands-api`)
- [x] A landing page with one button per role replaces the login form. Each button opens a real session for the role's demo account (`POST /api/auth/demo`), the password login is gone, and "Change role" replaces "Log out" (`feature/role-landing-page`)
- [x] Restore job, runnable locally: a nightly cron at 00:05 UTC copies the `seed_` tables back in one D1 batch, and `pnpm run restore` runs it locally (`feature/restore-job`)
- [x] Tests for every role against every protected route, in one list that fails when a route is added without it (`test/role-route-matrix`)
- [x] Remove `legacy-server/`, with JSON Server and `db.json`, and what the client kept for it: `axios-instance.ts`, the placeholder `api/products.ts` with its type, and `VITE_API_URL`. `pnpm audit` is now clean (`chore/remove-legacy-server`)
- [x] Rename the project from `e-commerce-admin` to Shopdesk, before anything is created on Cloudflare. The logo said DEVCOM, a name real organizations use, and the page title and manifest still came from the app template (`chore/rename-project`)
- [x] The Shopdesk logo and icons, and a new landing page: a short label, three highlights, and the four roles side by side, each with how many of the permissions it has, and a theme switch next to the language switch, there and in the header, in place of the item in the user menu. A role button now opens the dashboard at once: it used to stop on the landing page (`feature/landing-page-design`)
- [ ] Trial deploy to Cloudflare to measure the CPU time of password hashing and of the restore _(proposed)_. Postponed: the owner wants Base UI, the catalog and sales first, and to check them by hand locally

### 3. Base UI

Move the UI components from Radix UI to Base UI (`@base-ui/react`), one group per branch, before the catalog adds new screens. Both libraries can be installed while the work goes on. For each group:

- Use the Base UI versions of the shadcn/ui components as the reference, and keep the changes made here, such as the translated hidden texts in `components/ui`. Re-adding a component with the shadcn CLI overwrites them.
- Replace `asChild` with `render` where the app uses the component.
- Keep the app's own classes, so the look does not change. The Base UI registry styles of shadcn/ui (such as `base-vega`) differ in details, and stage 3 is no redesign.
- Replace Radix state selectors, such as `data-[state=open]`, with the Base UI ones, such as `data-open`.
- Check behavior differences against the tests and by hand. For example, Base UI tooltips open sooner than Radix ones.

Steps:

- [x] Remove `vaul` and the unused `components/ui/drawer.tsx` (`chore/remove-vaul`)
- [x] Label, separator, and `Slot` in button, badge, breadcrumb, form and sidebar. Button is Base UI's, which renders `<button type="button">`, so a submit button says `type="submit"` (all of them already did), and a link styled as a button is `<Button nativeButton={false} render={<Link … />}>`. Badge, the breadcrumb link, the sidebar parts and `FormControl` use `useRender` with a `render` prop. Label is a plain `<label>`. `@radix-ui/react-label`, `react-separator` and `react-slot` are gone (`refactor/base-ui-basics`)
- [x] Checkbox, switch and radio group. Each is a `<span>` with a hidden `<input>`, which takes the id, so a `<label htmlFor>` still toggles it. The state shows as `data-checked`, `data-unchecked` and `data-disabled`, not as `data-[state=…]` or the `:disabled` of a native control, and the label dims next to a disabled one with `peer-data-disabled`. Only `CMSwitchBox` is used in the app today: `cm-toggles.test.tsx` covers it, `CMCheckboxGroup` and `CMRadioGroup` (`refactor/base-ui-toggles`)
- [x] Tooltip and popover, including the date picker. `PopoverContent` and `TooltipContent` wrap Base UI's Portal, Positioner and Popup, and take `side`, `align` and their offsets as before. A trigger renders the element it gets as `render`, so `FormControl` now wraps the trigger: `<FormControl><PopoverTrigger render={<Button … />}>`. A trigger that is not a button adds `nativeButton={false}`. The popup's open state shows as `data-open` and `data-closed`, its side as `data-side`, and it grows from `--transform-origin`. The tooltip popup has no `tooltip` role. A sidebar menu button with `tooltip` renders through `TooltipTrigger`, though the app's sidebar passes none today. `cm-popups.test.tsx` covers the avatar picker and that tooltip, and `src/test/setup.ts` stubs `ResizeObserver` and `scrollIntoView` for cmdk. The same branch drops the landing page's "You are signed in as … → Continue" card, which flashed after a role button while the dashboard's chunk loaded, and sends signed-in visitors from `/` to the dashboard. The user form's permissions multiselect, disabled since the API derives permissions from the role but with chips that could still be removed, became a read-only list of the selected role's permissions, and `permissions` left the user form's schema. `cm-combobox-multiselect.tsx` is gone (`refactor/base-ui-popups`)
- [x] Dropdown menu. `components/ui/dropdown-menu.tsx` wraps Base UI's Menu and keeps only the parts the app uses. A trigger renders its button through `render`, and its open state shows as `data-popup-open`, not `data-[state=open]`. The item under the pointer or the keyboard shows as `data-highlighted`, in place of `:focus`. A link in a menu is `<DropdownMenuLinkItem render={<Link … />}>`, a real `<a>`, in place of an item inside a `<Link>` or a `<Link>` inside an item, and it closes the menu, which Base UI's link item does not by default. Checkbox and radio items keep the menu open, so the Columns menu now stays open while columns are toggled, and the language switcher sets `closeOnClick` to close on a choice as before. Base UI opens a menu on click, not on a key press, so the tests click the trigger (`refactor/base-ui-menu`)
- [x] Select. `components/ui/select.tsx` wraps Base UI's Select and keeps only the parts the app uses. Base UI's `Select.Value` shows the selected value itself, such as `administrator`, so each `Select` gets its options as `items` (a list of `{ value, label }` or an object), and the label shows. No choice is `null`, not `''`: the form and the URL keep `''` or leave the key out, so the usages turn one into the other. The popup opens below the trigger (`alignItemWithTrigger={false}`), as Radix's popper position did, not over it. `Select.Icon` shows a ▼ character unless it gets children. Base UI ignores a click on an option that had no pointerdown, so `cm-select.test.tsx` sends both, as a browser does (`refactor/base-ui-select`)
- [x] Dialog and sheet, including the sidebar on phones. `components/ui/dialog.tsx` and `components/ui/sheet.tsx` wrap Base UI's Dialog (Backdrop and Popup) and keep only the parts the app uses, with `data-open` and `data-closed` in place of `data-[state=…]`. Base UI waits for the closing animation before it unmounts a dialog, and the overlay goes with the dialog or sheet, not after its own animation as with Radix. So the overlay fades out as long as its popup and keeps its last frame (`data-closed:fill-mode-forwards`), or it snaps back for a moment and flickers. `DialogClose` renders its button through `render`. The confirm and change password dialogs imported `DialogDescription` and `DialogClose` straight from Radix, and now use ours. The sidebar's other props go on the sheet's popup, as on the desktop sidebar's `<div>`. The unused `CommandDialog` is gone. The client lists no `@radix-ui` package now: cmdk still brings in `@radix-ui/react-dialog` until the combobox step. `cm-dialogs.test.tsx` covers the confirm dialog and the sidebar on phones (`refactor/base-ui-dialog`)
- [x] Comboboxes: move from `cmdk`, which is built on Radix, to the Base UI Combobox, then remove `command.tsx` and `cmdk`. `components/ui/combobox.tsx` wraps Base UI's Combobox: an input to type in, styled as `Input`, with a button that opens the whole list. The owner chose it over Base UI's filterable Select, which keeps the old button with a search box inside its popup but is a preview API. `CMCombobox`, the country field, selects by code and filters by name in the active language (`createComboboxItems`, `locale`). Base UI opens the list only on input with an `inputType`, not on autofill, so `cm-combobox.test.tsx` sends one. The avatar picker used cmdk only as a grid, and is now Base UI's `ToggleGroup`: one avatar at most is pressed, pressing it again clears the choice, and the arrow keys move between them. `src/test/setup.ts` no longer stubs `ResizeObserver` and `scrollIntoView`, which only cmdk needed. No `@radix-ui` package is left in the lockfile (`refactor/base-ui-combobox`)
- [x] Remove the last `@radix-ui` packages, and update `components.json` and the README. The packages left with the steps above, so this step sets `components.json` to the `base-vega` style, where it named `new-york`, the Radix one, and replaces the last `data-[state=open]` classes, in the sidebar's menu button and action, with `data-popup-open`. The sidebar's own `data-state` (`expanded` or `collapsed`) and the table rows' `data-state="selected"` are the app's, not Radix's, and stay (`chore/remove-radix`)

### 4. Catalog

- [x] Categories API: the `languages`, `categories` and `category_translations` tables, the seed in English and Bulgarian, the restore copies, the routes, and tests for every role (`feature/categories-api`)
- [x] Languages API, which the categories forms need for their list of languages. A language is picked from a shared list of ISO 639-1 codes. The default language cannot be deleted or deactivated, a language with translations cannot be deleted, and another language becomes the default only once every category is translated into it (`feature/languages-api`)
- [x] Languages screen: a short list in the order of the forms, not a data table, as there are few languages and their order is what matters. A language is dragged by its handle (Pragmatic drag and drop), or moved with Move up and Move down in its menu, for the keyboard and screen readers, and the whole order is saved at once. The menu also renames a language in a dialog, makes it the default after a confirmation, activates or deactivates it, and deletes it. A language is added in a dialog, picked from the list, with its name in itself prefilled from `Intl.DisplayNames`. The default language cannot be deactivated or deleted (`feature/languages-ui`)
- [x] Categories screens: the tree, and the forms with every active language (`feature/categories-ui`). The list is one tree, not a data table: it loads every category at once, sorted by name in the interface language (more than 100 in pages of 100), and filters it as the search is typed, keeping the main category of each match and all the subcategories of a main category that matches. A main category's subcategories fold away. A category lists the active languages it has no translation in as badges, from `missingLanguages`, which the list API now sends. Its menu edits it, adds a subcategory under a main category (`/categories/create?parentId=…`), and deletes it after a confirmation. For one with subcategories it shows why it cannot be deleted in a dialog with one button (`hideCancel` in `useConfirmDialog`), without a request. Create and edit are pages: the main category, then one tab per active language (`components/ui/tabs.tsx`, Base UI's Tabs), the default language first, each with the name and description. A tab marks a language with no name, and one with an error, and sending the form opens the first tab with an error. A language whose name is emptied sends `null`, which removes its translation, and inactive languages keep theirs. A category with subcategories cannot change its parent. The edit page's breadcrumb says "Edit category", not the name, which the router would keep in the language it was loaded in
- [x] Categories order: a `position` column on `categories` and its `seed_` copy (`0007_add_category_position.sql`, which also numbers the categories that exist by id, level by level), positions in the seed, and an order route, which `feature/categories-scale` replaced with `POST /api/categories/:id/move`. The index on `parent_id` became one on `(parent_id, position)`. The manual order replaces sorting by name in the tree, the same in every language, and a new category goes last in its level. A category is dragged by its handle only within its own level (Pragmatic drag and drop), a main category with its subcategories, or moved with Move up and Move down in its menu. The new order shows at once and goes back if the API refuses it. Dragging is off during a search, which hides part of a level, but the menu still moves a category within its whole level. The parent still changes in the edit form (`feature/categories-order`)
- [x] Categories at scale, for a shop with thousands of categories (`feature/categories-scale`):
  - The tree no longer loads every category. It loads the main categories in pages of 50 (`useInfiniteQuery`, "Show N more"), and a main category's subcategories, as a level of their own, only once it is opened. Main categories start closed.
  - The search goes to the server through `q`, 300 ms after the last key, and shows the matches of every level as one flat list by name, each subcategory after its main category's name, also in pages of 50. Nothing moves in the results, as the levels are mixed.
  - `POST /api/categories/:id/move` replaced the route that took a whole level. A drop sends the row it lands on as `beforeId` or `afterId`, and Move up and Move down send the loaded neighbour. The new place shows at once (`moveInPages` keeps each loaded page its length) and goes back if the API refuses it. The last loaded row cannot move down while more are not loaded.
  - The form's main category field is a combobox (`category-parent-field.tsx`) that lists the first 20 main categories in their order, or searches them on the server as it is typed (`filter={null}`, `filteredItems`), and keeps the chosen one's name. The category's own page, and the parent that "Add subcategory" chose, load in the interface language for that name.
  - A failed refresh keeps the rows a level had, and only a level with no rows shows the error and "Try again".
  - The tests answer through a fake API (`src/test/fake-categories-api.ts`), which pages, searches and moves as the real one does, so they go through the real query options.
  - Not done: virtualization (TanStack Virtual), which a level of thousands would need, and a cheaper search. `LIKE '%…%'` reads every category's translations, so with thousands of categories each search costs thousands of D1 reads. SQLite's FTS5, which D1 supports, would fix that if it matters.
- [ ] Products, with content in `en` and `bg`, search, filters and stock
- [ ] Image upload to R2

### 5. Sales

- [ ] Orders, with items and status changes
- [ ] Discounts
- [ ] Dashboard: sales chart, best customers, best-selling products

### 6. Release 1.0.0

- [ ] Full seed data set and nightly cron in production
- [ ] Rate limits on signing in (each one writes a session row) and on uploads _(proposed)_
- [ ] Deploy to the subdomain
- [ ] Tag `v1.0.0`, then set up tag-triggered CI/CD in GitHub

## Open questions

- Who may read the list of languages? `GET /api/languages` needs `view_languages`, which only the administrator has. That is enough for the categories forms, as only the administrator edits categories, but the manager and the employee edit products, whose forms will need the list too. Decide with the products: give them `view_languages`, or let any signed-in user read the list.
- Which subdomain will be used? `shopdesk.` or the shorter `shop.` _(proposed)_.
- When can TypeScript move to 7? typescript-eslint caps TypeScript below 6.1, because TypeScript 7 no longer ships the old compiler API and typescript-eslint has not moved to the new one from 7.1 ([typescript-eslint#10940](https://github.com/typescript-eslint/typescript-eslint/issues/10940)). When it supports 7, upgrade and drop this item. Until then, TypeScript 6 errors on every option that 7 removes, which keeps the move small.
- Should some avatars be replaced? A few show real people or characters owned by others: `donald-trump`, `marilyn-monroe`, `albert-einstein`, `charlie-chaplin`, `batman-comics`, `harley-quinn` and `breaking-bad`. In a public demo, invented characters avoid questions of likeness and copyright. Avatar ids are stored in user records, so replacing one also needs a change to the seed data. The seed users do not use these avatars.

## Working rules

- Branch from `main`, named `<type>/<short-description>`, for example `feature/products-crud`. Types: `feature`, `bugfix`, `test`, `doc`, `refactor`, `chore`.
- Keep a branch to one step of a stage, and merge it through a pull request. Small pull requests are slower but easier to follow and to revert.
- Before 1.0.0, deploy by hand with Wrangler. Do not add deploy pipelines.
- Never commit secrets. Local ones go in `.dev.vars` (add it to `.gitignore`), production ones in `wrangler secret`.
- Change the database only through migrations, never by editing one that has been applied. Change a `seed_` copy together with its table.
- Do not edit `client/src/routeTree.gen.ts`, it is generated.
- Dates without a time, such as a birth date, travel and are stored as `'YYYY-MM-DD'` strings. Convert them with `toISODate` and `parseISODate` from `client/src/lib/utils.ts`, and show them with `formatISODate` from `useFormat()`. Never use `toISOString()` or `new Date('YYYY-MM-DD')` for them: both go through UTC and shift the day.
- Style: Prettier without semicolons, with single quotes. Import from `client/src` with the `@/` alias.
