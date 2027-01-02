# Shopdesk

Shopdesk is an example admin panel for an online shop, built with React 19, Vite, TypeScript, Tailwind CSS, shadcn/ui and the TanStack libraries (Router, Query and Table). Visitors pick one of four roles on the start page, and each role sees and can do different things.

**Live demo:** https://shopdesk.rastiv.dev, which opens with version 1.0.0. Until then, [run it on your computer](#getting-started).

It is a full-stack app for Cloudflare: a Hono API on Workers, a D1 database and R2 for uploads.

## Features

- A start page with one button per role: administrator, manager, moderator and accountant. There is no login form: each button signs you in as that role's demo account, and the server checks every request against the role.
- A page for each customer: what they spent, how often they order, their segment (new, regular, VIP or lapsed), orders, addresses and the consent for advertising. Guests, who ordered without an account, are there too.
- Users, customers and brands of a shop for sports shoes and clothing, each with a list, create and edit pages and delete. Lists can be searched, filtered, sorted and paged, and you can choose which columns to show.
- Settings: the shop's name, contacts and currency, the catalog's languages, the VAT rate, the payment and shipping methods, and a table of what each role may do.
- The languages the catalog is written in, in the settings: add one from a list, with its name filled in, drag them into the order the forms show them, choose the default, or deactivate one. The default language cannot be deleted, and a language that has translations can only be deactivated.
- Categories as a tree of main categories and their subcategories, built for a shop with thousands of them: the tree loads a level a part at a time, a main category's subcategories only when you open it, and searches on the server as you type. Drag a category by its handle, or use its menu, to set its place among the others of its level, an order that is the same in every language. A category is written in every active language, one tab each, and the list marks a category that has no translation in one of them. A category with subcategories cannot be deleted.
- Products in a table with their colors, sizes and stock, with a search by name or SKU and filters by category, brand, audience, color and stock. The list marks what is sold out, and a form creates and edits them, with an SKU and stock for each color and size.
- A profile page for the signed-in user.
- English and Bulgarian, except the start page, which is only in English. The app follows the browser's language until you pick one in the header. Dates, numbers and the date picker follow the language too.
- Light and dark themes, and a layout that works on phones.
- A list of orders, with a search by number, name or email, filters by status, payment, delivery, amount and period, and what is left to pay or to refund. A cancelled order can be deleted, unless money was paid for it.
- The page of an order: its items, totals and history, and the steps from accepted to delivered, each confirmed first. Some of the items or all of them can be returned, and what is due is paid or refunded.
- Payments: a journal of what was paid and refunded over all the orders, with the totals and the VAT for a month, a quarter or any period, and a CSV file for the accountant.
- Discounts: promo codes for a percent or an amount off, for everyone or for chosen customer segments, with a period and limits of use. The list shows how often each code was used and what it brought, and leads to its orders.
- A dashboard: what waits to be done, the sales of a chosen period, and the best products and customers.
- A REST API with its own documentation, which describes every route and can send requests.

## Tech stack

| Area | Libraries |
| --- | --- |
| UI | React 19, Tailwind CSS 4, shadcn/ui on Base UI, lucide-react, morphico |
| Routing and data | TanStack Router, TanStack Query, TanStack Table, axios |
| Forms | react-hook-form, Zod 4 |
| Languages | i18next, react-i18next, `Intl` |
| Tooling | Vite 8, TypeScript 6, ESLint, Prettier, Vitest with jsdom |
| Backend | Hono 5 on Cloudflare Workers, D1 (SQLite), Drizzle ORM, Zod 4, Wrangler, Vitest in the Workers runtime |

## Getting started

Everything runs on your computer. You need no Cloudflare account, no Docker and no `.env` file: Wrangler, which is installed with the project, simulates the database and the file storage. Run all the commands in the root folder of the project.

### 1. Install the tools

- [Git](https://git-scm.com/downloads)
- [Node.js](https://nodejs.org) 22.22.2 or later, 24.15 or later, or 26 or later. Check it with `node --version`.
- [pnpm](https://pnpm.io/installation), for example with `npm install --global pnpm`. Any recent version will do: it switches to the one the project pins.

### 2. Get the code

```bash
git clone https://github.com/rastiv/shopdesk.git
cd shopdesk
```

### 3. Install the packages

```bash
pnpm install
```

This installs all three parts of the project at once. Use pnpm and not npm, as the project is a pnpm workspace.

### 4. Create the local database

```bash
pnpm --filter ./server run db:migrate
```

This creates the tables. When it lists the migrations and asks whether to continue, answer `y`. The database is a file in `server/.wrangler/`, which Git ignores.

### 5. Seed the database

```bash
pnpm --filter ./server run db:seed
```

This fills the tables with the demo data: 8 users, 250 customers, 20 brands, 27 categories, 58 products, 9 discounts and 1,000 orders, all made up. Without this step the role buttons cannot sign you in.

### 6. Start the project

```bash
pnpm dev
```

This starts both parts and keeps running. Stop it with `Ctrl+C`.

| Address | What it is |
| --- | --- |
| http://localhost:3000 | The app |
| http://localhost:3000/docs | The documentation of the REST API |
| http://localhost:3000/api/health | A check that the API and its database work: it answers `{"status":"ok"}` |
| http://localhost:8787 | The API itself. The app reaches it through port 3000 |

Open http://localhost:3000 and choose a role. There is no password.

### 7. Open the REST API documentation

The documentation starts with the project, so there is nothing else to run. While `pnpm dev` runs:

1. Open http://localhost:3000 and choose a role, such as Administrator. The documentation uses the same session, so its requests are made as that role.
2. Open http://localhost:3000/docs in the same browser. It describes every route: who may call it, what it takes and what it answers.
3. Open a route, press **Try it out** and then **Execute**. Requests with a JSON body are filled in with an example that fits the demo data.

The requests are real and change your local data. The next section shows how to put it back.

The page reads `client/public/openapi.json`, which is in the repository. Write it again only after you change a route or its rules:

```bash
pnpm --filter ./server run docs
```

## Working with the local database

**Put the demo data back.** While `pnpm dev` runs, in a second terminal:

```bash
pnpm --filter ./server run restore
```

This is the job that runs every night at 00:05 UTC in production. It removes what was changed, deletes the uploaded images, moves the dates of the orders up to yesterday, and signs everyone out.

**After you pull new changes,** stop `pnpm dev`, then install, migrate and seed again. The seed replaces all the data:

```bash
pnpm install
pnpm --filter ./server run db:migrate
pnpm --filter ./server run db:seed
```

**Start from nothing.** Stop `pnpm dev`, delete the folder `server/.wrangler/state`, and repeat steps 4 and 5.

## When something does not work

| What you see | What to do |
| --- | --- |
| The role buttons show an error | The database has no tables or no data. Do steps 4 and 5 |
| `/api` requests fail, but the app opens | The API does not run, or not on port 8787. Look at the lines that start with `server` in the terminal of `pnpm dev` |
| The app opens on port 3001 | Port 3000 is taken, often by an earlier `pnpm dev`. Stop that one and start again |
| `restore` says that the Worker is not running | Start `pnpm dev` first, and run `restore` in a second terminal |
| pnpm refuses the version of Node.js | Install one of the versions in step 1 |

## How the project is organized

The repository is a pnpm workspace with three parts:

- `client/`: the React app.
- `server/`: the REST API, a Cloudflare Worker with a D1 database and R2 for the uploaded images. It keeps sessions in an `HttpOnly` cookie and checks the permissions of every request.
- `shared/`: what both use, such as the roles and permissions, the rules for orders and discounts, and the country, language and currency codes.

In development, requests to `/api` go to the Worker through the Vite dev server, so the app and the API share one origin, as they do in production, where one Worker serves both.

## Scripts

Run these in the root, for all parts at once, or in `client/` or `server/`, for one part:

| Command | What it does |
| --- | --- |
| `pnpm dev` | Starts the development servers |
| `pnpm test` | Runs the tests once. The API tests run inside workerd, the Workers runtime |
| `pnpm run lint` | Runs ESLint |
| `pnpm run typecheck` | Runs the TypeScript compiler without building |
| `pnpm run check` | Formats with Prettier and fixes what ESLint can |
| `pnpm run build` | Type-checks, then builds the app to `client/dist/` |

`pnpm run serve` in `client/` serves the built app, to check the production build.

## Releases

Pushing a tag such as `v1.0.0` on `main` runs the checks, applies the new migrations and deploys to Cloudflare ([deploy.yml](.github/workflows/deploy.yml)). A merge into `main` deploys nothing.

## Roles and demo accounts

Open http://localhost:3000 and choose a role. You are signed in as its demo account:

| Role | Demo account |
| --- | --- |
| Administrator | `admin@example.com` |
| Manager | `manager@example.com` |
| Moderator | `moderator@example.com` |
| Accountant | `accountant@example.com` |

"Change role" in the menu at the top right takes you back to the start page.

These four accounts stay usable for every visitor: you can change their name, address, phone and avatar, but not their email, role or status, and you cannot delete them. The other users are free to edit or delete. No one can delete their own account, deactivate it or change its role.

What each role can do on the finished screens:

| Role | Users | Customers | Brands |
| --- | --- | --- | --- |
| Administrator | View, add, edit, delete | View, add, edit, delete | View, add, edit, delete |
| Manager | View | View, add, edit, delete | View |
| Moderator | – | View | View |
| Accountant | – | View | – |

The full mapping of roles to permissions is in [`shared/src/roles.ts`](shared/src/roles.ts).

> [!WARNING]
> Anyone can sign in as any role from the start page, by design: this is a public demo. The API checks the permissions of every request, but the sign-in itself is not meant for a real app.

## License

[MIT](LICENSE)
