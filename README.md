# E-commerce admin panel

An example admin panel for an online shop, built with React 19, Vite, TypeScript, Tailwind CSS, shadcn/ui and the TanStack libraries (Router, Query and Table). It has sign-in with four roles, and each role sees and can do different things.

The project is being rebuilt into a full-stack app on Cloudflare, with a Hono API, a D1 database and R2 for uploads. Stage 1 is done: the dependencies are up to date, the client has tests, and the interface is in English and Bulgarian. Stage 2, the new backend, is in progress. Until it is finished, sign-in, users, customers and brands still run on [JSON Server](https://github.com/typicode/json-server) with [json-server-auth](https://github.com/jeremyben/json-server-auth). See [Roadmap](#roadmap).

## Features

- Sign-in with four roles: administrator, manager, employee and guest.
- Users, customers and brands, each with a list, create and edit pages and delete. Lists can be searched, filtered, sorted and paged, and you can choose which columns to show.
- A profile page for the signed-in user.
- English and Bulgarian. The app follows the browser's language until you pick one in the header. Dates, numbers and the date picker follow the language too.
- Light and dark themes, and a layout that works on phones.

Products, categories, orders, discounts, languages and the dashboard cards are placeholders for now.

## Tech stack

| Area | Libraries |
| --- | --- |
| UI | React 19, Tailwind CSS 4, shadcn/ui (Radix UI), lucide-react |
| Routing and data | TanStack Router, TanStack Query, TanStack Table, axios |
| Forms | react-hook-form, Zod 4 |
| Languages | i18next, react-i18next, `Intl` |
| Tooling | Vite 8, TypeScript 6, ESLint, Prettier, Vitest with jsdom |
| New backend (in progress) | Hono 5 on Cloudflare Workers, D1 (SQLite), Drizzle ORM, Wrangler, Vitest in the Workers runtime |
| Backend today | JSON Server with json-server-auth |

## Getting started

You need Node.js 22.22.2 or later, 24.15 or later, or 26 or later, and [pnpm](https://pnpm.io/installation). Any recent pnpm will do: it switches to the version the project pins.

The repository is a pnpm workspace with four parts:

- `client/`: the React app.
- `server/`: the new API, a Cloudflare Worker with a local D1 database. It needs no Cloudflare account. It already has sign-in with sessions in an `HttpOnly` cookie and checks permissions, but the app does not use it for that yet.
- `shared/`: the roles and permissions, used by both the app and the API.
- `legacy-server/`: JSON Server, which the app still uses for sign-in and data while stage 2 is in progress.

Install everything once from the root, then create the tables of the local database and fill it with the demo users. Run `db:migrate` again after each new migration. `db:seed` puts the demo data back, replacing what is there:

```bash
pnpm install
pnpm --filter ./server run db:migrate
pnpm --filter ./server run db:seed
```

Start the app, the API and JSON Server with one command:

```bash
pnpm dev
```

This runs JSON Server on http://localhost:3001, the Worker on http://localhost:8787 and the app on http://localhost:3000. To start only one part, run `pnpm dev` in its folder.

The app finds JSON Server through `VITE_API_URL` in `client/.env.development`. Requests to `/api` go to the Worker through the Vite dev server, so in development the app and the API share one origin, as they will in production. To check the new API, open http://localhost:3000/api/health.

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

Sign in with one of these accounts:

| Role | Email | Password |
| --- | --- | --- |
| Administrator | `admin01@devcom.io` | `Admin@01` |
| Manager | `manager01@devcom.io` | `Manager@01` |
| Employee | `employee01@devcom.io` | `Employee@01` |
| Guest | `guest01@devcom.io` | `Guest@01` |

What each role can do on the finished screens:

| Role | Users | Customers | Brands |
| --- | --- | --- | --- |
| Administrator | View, add, edit, delete | View, add, edit, delete | View, add, edit, delete |
| Manager | View | View, add, edit, delete | View |
| Employee | – | View | – |
| Guest | – | View | – |

The full mapping of roles to permissions is in [`shared/src/roles.ts`](shared/src/roles.ts).

> [!WARNING]
> Today the permissions are checked only in the browser. JSON Server does not check them, so anyone who calls the API directly can change any data, including their own role. The access token is kept in `localStorage`. Stage 2 fixes both: the API checks every permission, and the session moves to an `HttpOnly` cookie. Until then, do not reuse this setup in a real app.

## Roadmap

1. **Foundation** (done): fix the build and lint, add tests, upgrade the dependencies, add English and Bulgarian.
2. **Backend, login and RBAC**: a Hono API on Cloudflare Workers with a D1 database, sessions in cookies, and permissions checked on the server, with tests for every role.
3. **Base UI**: move the UI components from Radix UI to [Base UI](https://base-ui.com), before the catalog adds new screens.
4. **Catalog**: categories and products with content in both languages, and image uploads to R2.
5. **Sales**: orders, discounts and a dashboard with real figures.
6. **Release 1.0.0**: a public demo with seeded data that a nightly job restores.

## Screenshots

These were taken before the English and Bulgarian versions were added, so they do not show the language switcher.

![Login page](./screenshots/login.jpg)
![Dashboard](./screenshots/dashboard.jpg)
![Users, light theme](./screenshots/users-light.jpg)
![Users, dark theme](./screenshots/users-dark.jpg)
![Users on a phone](./screenshots/users-mobile.jpg)
![Editing a customer](./screenshots/customer-edit.jpg)

## License

[MIT](LICENSE)
