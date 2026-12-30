CREATE TABLE `customer_addresses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`customer_id` integer NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`phone` text,
	`country` text NOT NULL,
	`city` text NOT NULL,
	`postal_code` text,
	`address` text,
	`is_default` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `customer_addresses_customer_id_index` ON `customer_addresses` (`customer_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `customer_addresses_default_index` ON `customer_addresses` (`customer_id`) WHERE "customer_addresses"."is_default" = 1;--> statement-breakpoint
ALTER TABLE `customers` ADD `registered_at` text;--> statement-breakpoint
ALTER TABLE `customers` ADD `marketing_consent_at` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `postal_code` text;--> statement-breakpoint
-- The customers so far are registered, and their address is their default one
UPDATE `customers` SET `registered_at` = `created_at`;--> statement-breakpoint
INSERT INTO `customer_addresses` (`customer_id`, `first_name`, `last_name`, `phone`, `country`, `city`, `address`, `is_default`) SELECT `id`, `first_name`, `last_name`, `phone`, `country`, `city`, `address`, 1 FROM `customers` ORDER BY `id`;--> statement-breakpoint
-- The same in the seed_ copies. The seed script fills in the rest.
ALTER TABLE `seed_customers` ADD `registered_at` text;--> statement-breakpoint
ALTER TABLE `seed_customers` ADD `marketing_consent_at` text;--> statement-breakpoint
ALTER TABLE `seed_orders` ADD `postal_code` text;--> statement-breakpoint
UPDATE `seed_customers` SET `registered_at` = `created_at`;--> statement-breakpoint
CREATE TABLE `seed_customer_addresses` AS SELECT * FROM `customer_addresses` WHERE 0;--> statement-breakpoint
INSERT INTO `seed_customer_addresses` SELECT row_number() OVER (ORDER BY `id`), `id`, `first_name`, `last_name`, `phone`, `country`, `city`, NULL, `address`, 1 FROM `seed_customers`;
