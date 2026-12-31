CREATE TABLE `discounts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`code` text NOT NULL,
	`description` text,
	`type` text NOT NULL,
	`value` integer NOT NULL,
	`min_total` integer,
	`segments` text DEFAULT '[]' NOT NULL,
	`starts_at` text,
	`ends_at` text,
	`max_uses` integer,
	`once_per_customer` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`used_count` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "discounts_type_check" CHECK(type IN ('percent', 'amount')),
	CONSTRAINT "discounts_value_check" CHECK(value > 0 AND (type <> 'percent' OR value <= 100)),
	CONSTRAINT "discounts_uses_check" CHECK(used_count >= 0 AND (max_uses IS NULL OR used_count <= max_uses))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `discounts_code_unique` ON `discounts` (`code`);--> statement-breakpoint
ALTER TABLE `orders` ADD `discount_id` integer REFERENCES discounts(id);--> statement-breakpoint
ALTER TABLE `orders` ADD `discount_code` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `discount_type` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `discount_value` integer;--> statement-breakpoint
ALTER TABLE `orders` ADD `discount_total` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX `orders_discount_id_index` ON `orders` (`discount_id`) WHERE discount_id IS NOT NULL;