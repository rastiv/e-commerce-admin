import { defineConfig } from 'drizzle-kit'

// `npm run db:generate` compares src/db/schema.ts with the last migration
// and writes the difference as a new SQL file in migrations/. Wrangler
// applies those files to D1. Never edit a migration that has been applied:
// change the schema and generate a new one.
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/db/schema.ts',
  out: './migrations',
})
