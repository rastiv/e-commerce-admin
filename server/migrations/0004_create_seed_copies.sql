-- Custom SQL migration file, put your code below! --
-- Read-only copies of the demo data, which the nightly restore copies back
-- into the real tables (see src/restore/statements.ts). They have the same
-- columns in the same order, and no keys, indexes or checks: the seed
-- script fills them once, and nothing else writes to them.
--
-- Drizzle does not know these tables. When a migration changes the columns
-- of users, customers or brands, change the seed_ copy in the same way.
-- test/restore.test.ts checks that the columns match.
CREATE TABLE `seed_users` AS SELECT * FROM `users` WHERE 0;
--> statement-breakpoint
CREATE TABLE `seed_customers` AS SELECT * FROM `customers` WHERE 0;
--> statement-breakpoint
CREATE TABLE `seed_brands` AS SELECT * FROM `brands` WHERE 0;
