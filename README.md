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

You need Node.js 22.22.2 or later, 24.15 or later, or 26 or later.

While stage 2 is in progress, three parts run side by side, each in its own terminal. Start JSON Server, which the app still uses for sign-in and data:

```bash
cd legacy-server
npm install
npm run dev     # JSON Server on http://localhost:3001
```

Start the new API, a Cloudflare Worker with a local D1 database. It needs no Cloudflare account. `db:migrate` creates the tables, and is needed again after each new migration:

```bash
cd server
npm install
npm run db:migrate
npm run dev     # Worker on http://localhost:8787
```

Then the app:

```bash
cd client
npm install
npm run dev     # app on http://localhost:3000
```

The app finds JSON Server through `VITE_API_URL` in `client/.env.development`. Requests to `/api` go to the Worker through the Vite dev server, so in development the app and the API share one origin, as they will in production. To check the new API, open http://localhost:3000/api/health.

In `server/`, `npm test` runs the API tests inside workerd, the Workers runtime, and `npm run typecheck` and `npm run lint` work as in the client.

### Client scripts

Run these in `client/`:

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server on port 3000 |
| `npm run build` | Type-checks, then builds to `dist/` |
| `npm run serve` | Serves the built app, to check the production build |
| `npm test` | Runs the tests once |
| `npm run lint` | Runs ESLint |
| `npm run typecheck` | Runs the TypeScript compiler without building |
| `npm run check` | Formats with Prettier and fixes what ESLint can |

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

The full mapping of roles to permissions is in [`client/src/lib/roles.ts`](client/src/lib/roles.ts).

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
