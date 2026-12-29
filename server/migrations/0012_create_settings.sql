CREATE TABLE `settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`shop_name` text NOT NULL,
	`email` text,
	`phone` text,
	`address` text,
	`currency` text DEFAULT 'EUR' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "settings_one_row_check" CHECK(id = 1)
);

--> statement-breakpoint
-- The one row, so the shop always has settings
INSERT INTO `settings` (`id`, `shop_name`) VALUES (1, 'Shopdesk');
