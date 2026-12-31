# Shopdesk

Shopdesk is an example admin panel for an online shop, built with React 19, Vite, TypeScript, Tailwind CSS, shadcn/ui and the TanStack libraries (Router, Query and Table). Visitors pick one of four roles on the start page, and each role sees and can do different things.

The project is being rebuilt into a full-stack app on Cloudflare, with a Hono API, a D1 database and R2 for uploads. Stage 1 is done: the dependencies are up to date, the client has tests, and the interface is in English and Bulgarian. Stage 2, the new backend, is done except a trial deploy, and stage 3 moved the UI components to Base UI. Stage 4, the catalog, is done too: languages, categories, and products with their variants and images. Sales come next. Every screen that works now runs on the new API: sign-in, users, the profile, customers, brands, languages, categories and products. The old [JSON Server](https://github.com/typicode/json-server) backend is gone. See [Roadmap](#roadmap).

## Features

- A start page with one button per role: administrator, manager, moderator and accountant. There is no login form: each button signs you in as that role's demo account, and the server checks every request against the role.
- A page for each customer: what they spent, how often they order, their segment (new, regular, VIP or lapsed), orders, addresses and the consent for advertising. Guests, who ordered without an account, are there too.
- Users, customers and brands of a shop for sports shoes and clothing, each with a list, create and edit pages and delete. Lists can be searched, filtered, sorted and paged, and you can choose which columns to show.
- Settings: the shop's name, contacts and currency, the catalog's languages, the VAT rate, the payment and shipping methods, and a table of what each role may do.
- The languages the catalog is written in, in the settings: add one from a list, with its name filled in, drag them into the order the forms show them, choose the default, or deactivate one. The default language cannot be deleted, and a language that has translations can only be deactivated.
- Categories as a tree of main categories and their subcategories, built for a shop with thousands of them: the tree loads a level a part at a time, a main category's subcategories only when you open it, and searches on the server as you type. Drag a category by its handle, or use its menu, to set its place among the others of its level, an order that is the same in every language. A category is written in every active language, one tab each, and the list marks a category that has no translation in one of them. A category with subcategories cannot be deleted.
- Products in a table with their colors, sizes and stock, with a search by name or SKU and filters by category, brand, audience, color and stock. The list marks what is sold out, and a form creates and edits them, with an SKU and stock for each color and size.
- A profile page for the signed-in user.
- English and Bulgarian. The app follows the browser's language until you pick one in the header. Dates, numbers and the date picker follow the language too.
- Light and dark themes, and a layout that works on phones.
- A list of orders, with a search by number, name or email, filters by status, payment, delivery, amount and period, and what is left to pay or to refund. A cancelled order can be deleted, unless money was paid for it.
- The page of an order: its items, totals and history, and the steps from accepted to delivered, each confirmed first. Some of the items or all of them can be returned, and what is due is paid or refunded.
- Payments: a journal of what was paid and refunded over all the orders, with the totals and the VAT for a month, a quarter or any period, and a CSV file for the accountant.
- Discounts: promo codes for a percent or an amount off, for everyone or for chosen customer segments, with a period and limits of use. The list shows how often each code was used and what it brought, and leads to its orders.
- A dashboard: what waits to be done, the sales of a chosen period, and the best products and customers.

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

You need Node.js 22.22.2 or later, 24.15 or later, or 26 or later, and [pnpm](https://pnpm.io/installation). Any recent pnpm will do: it switches to the version the project pins.

The repository is a pnpm workspace with three parts:

- `client/`: the React app.
- `server/`: the new API, a Cloudflare Worker with a local D1 database. It needs no Cloudflare account. It handles sign-in, with sessions in an `HttpOnly` cookie, users, the profile, customers, brands, products, categories, the catalog's languages and the shop's settings, and checks the permissions of every request.
- `shared/`: the roles and permissions, the country, language and currency codes, and the product colors and audiences, used by both the app and the API.

Install everything once from the root, then create the tables of the local database and fill it with the demo data: the users, 250 customers, registered and guests, 20 brands, 27 categories, 58 products with drawn pictures and 1,000 orders, all made up. Run `db:migrate` again after each new migration. `db:seed` puts the demo data back, replacing what is there:

```bash
pnpm install
pnpm --filter ./server run db:migrate
pnpm --filter ./server run db:seed
```

Start the app and the API with one command:

```bash
pnpm dev
```

This runs the Worker on http://localhost:8787 and the app on http://localhost:3000. To start only one part, run `pnpm dev` in its folder.

Requests to `/api` go to the Worker through the Vite dev server, so in development the app and the API share one origin, as they will in production. To check the new API, open http://localhost:3000/api/health. Its documentation is at http://localhost:3000/docs. It covers the catalog, the orders, the payments, the customers and the discounts so far, and can send requests as the role you are signed in with.

Every night at 00:05 UTC the Worker puts the demo data back, so what visitors changed goes away and everyone is signed out. To run this restore now, while `pnpm dev` runs:

```bash
pnpm --filter ./server run restore
```

### Scripts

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

## Roles and demo accounts

Open http://localhost:3000 and choose a role. You are signed in as its demo account:

| Role | Demo account |
| --- | --- |
| Administrator | `admin@example.com` |
| Manager | `manager@example.com` |
| Moderator | `moderator@example.com` |
| Accountant | `accountant@example.com` |

"Change role" in the menu at the top right takes you back to the start page.

These four accounts stay usable for every visitor: you can change their name, address, phone and avatar, but not their email, password, role or status, and you cannot delete them. The other users are free to edit or delete. No one can delete their own account, deactivate it or change its role.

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

## Roadmap

1. **Foundation** (done): fix the build and lint, add tests, upgrade the dependencies, add English and Bulgarian.
2. **Backend, login and RBAC**: a Hono API on Cloudflare Workers with a D1 database, sessions in cookies, and permissions checked on the server, with tests for every role.
3. **Base UI** (done): move the UI components from Radix UI to [Base UI](https://base-ui.com), before the catalog adds new screens.
4. **Catalog**: categories and products with content in English and Bulgarian, languages managed from the admin panel, and image uploads to R2.
5. **Sales**: orders, discounts and a dashboard with real figures.
6. **Release 1.0.0**: a public demo with seeded data that a nightly job restores.

## Screenshots

These were taken before the English and Bulgarian versions were added, so they do not show the language switcher. The first one shows the old login page, which the start page with the role buttons has replaced.

![Login page](./screenshots/login.jpg)
![Dashboard](./screenshots/dashboard.jpg)
![Users, light theme](./screenshots/users-light.jpg)
![Users, dark theme](./screenshots/users-dark.jpg)
![Users on a phone](./screenshots/users-mobile.jpg)
![Editing a customer](./screenshots/customer-edit.jpg)

## License

[MIT](LICENSE)
