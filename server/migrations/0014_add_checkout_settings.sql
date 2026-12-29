CREATE TABLE `shipping_method_translations` (
	`method_id` integer NOT NULL,
	`language` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	PRIMARY KEY(`method_id`, `language`),
	FOREIGN KEY (`method_id`) REFERENCES `shipping_methods`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`language`) REFERENCES `languages`(`code`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `shipping_methods` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`price` integer NOT NULL,
	`free_from` integer,
	`is_active` integer DEFAULT true NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
ALTER TABLE `settings` ADD `vat_rate` integer DEFAULT 2000 NOT NULL;--> statement-breakpoint
ALTER TABLE `settings` ADD `vat_number` text;--> statement-breakpoint
ALTER TABLE `settings` ADD `cash_on_delivery_active` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `settings` ADD `cash_on_delivery_fee` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `settings` ADD `bank_transfer_active` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `settings` ADD `bank_holder` text;--> statement-breakpoint
ALTER TABLE `settings` ADD `iban` text;--> statement-breakpoint
ALTER TABLE `settings` ADD `card_active` integer DEFAULT false NOT NULL;