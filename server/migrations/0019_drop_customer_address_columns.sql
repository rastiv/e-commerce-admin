ALTER TABLE `customers` DROP COLUMN `country`;--> statement-breakpoint
ALTER TABLE `customers` DROP COLUMN `city`;--> statement-breakpoint
ALTER TABLE `customers` DROP COLUMN `address`;--> statement-breakpoint
-- The same in the seed_ copy
ALTER TABLE `seed_customers` DROP COLUMN `country`;--> statement-breakpoint
ALTER TABLE `seed_customers` DROP COLUMN `city`;--> statement-breakpoint
ALTER TABLE `seed_customers` DROP COLUMN `address`;
