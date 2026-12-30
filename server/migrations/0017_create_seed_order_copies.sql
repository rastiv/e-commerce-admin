-- Read-only copies of the demo orders, and the new column of the settings in
-- their copy, as in 0004_create_seed_copies.sql. When a migration changes the
-- columns of one of these tables, change its seed_ copy in the same way.
CREATE TABLE `seed_orders` AS SELECT * FROM `orders` WHERE 0;
--> statement-breakpoint
CREATE TABLE `seed_order_items` AS SELECT * FROM `order_items` WHERE 0;
--> statement-breakpoint
CREATE TABLE `seed_order_events` AS SELECT * FROM `order_events` WHERE 0;
--> statement-breakpoint
ALTER TABLE `seed_settings` ADD `return_days` integer DEFAULT 15 NOT NULL;
