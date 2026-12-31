-- A read-only copy of the demo discounts, and the new columns of the orders
-- in their copy, as in 0004_create_seed_copies.sql. When a migration changes
-- the columns of one of these tables, change its seed_ copy in the same way.
CREATE TABLE `seed_discounts` AS SELECT * FROM `discounts` WHERE 0;
--> statement-breakpoint
ALTER TABLE `seed_orders` ADD `discount_id` integer;
--> statement-breakpoint
ALTER TABLE `seed_orders` ADD `discount_code` text;
--> statement-breakpoint
ALTER TABLE `seed_orders` ADD `discount_type` text;
--> statement-breakpoint
ALTER TABLE `seed_orders` ADD `discount_value` integer;
--> statement-breakpoint
ALTER TABLE `seed_orders` ADD `discount_total` integer DEFAULT 0 NOT NULL;
