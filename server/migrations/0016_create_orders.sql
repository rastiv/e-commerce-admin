CREATE TABLE `order_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order_id` integer NOT NULL,
	`type` text NOT NULL,
	`user_id` integer,
	`user_name` text,
	`details` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "order_events_type_check" CHECK(type IN ('created', 'edited', 'processing', 'packed', 'shipped', 'delivered', 'cancelled', 'returned', 'paid', 'refunded'))
);
--> statement-breakpoint
CREATE INDEX `order_events_order_id_index` ON `order_events` (`order_id`);--> statement-breakpoint
CREATE TABLE `order_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order_id` integer NOT NULL,
	`variant_id` integer,
	`names` text NOT NULL,
	`sku` text NOT NULL,
	`color` text,
	`size` text,
	`price` integer NOT NULL,
	`quantity` integer NOT NULL,
	`returned_quantity` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "order_items_quantity_check" CHECK(quantity > 0 AND returned_quantity BETWEEN 0 AND quantity)
);
--> statement-breakpoint
CREATE INDEX `order_items_order_id_index` ON `order_items` (`order_id`);--> statement-breakpoint
CREATE INDEX `order_items_variant_id_index` ON `order_items` (`variant_id`);--> statement-breakpoint
CREATE TABLE `orders` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`customer_id` integer NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`payment_method` text NOT NULL,
	`payment_status` text DEFAULT 'unpaid' NOT NULL,
	`email` text NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`phone` text,
	`country` text NOT NULL,
	`city` text NOT NULL,
	`address` text,
	`shipping_method_id` integer,
	`shipping_names` text NOT NULL,
	`currency` text NOT NULL,
	`vat_rate` integer NOT NULL,
	`items_total` integer NOT NULL,
	`shipping_price` integer NOT NULL,
	`payment_fee` integer NOT NULL,
	`total` integer NOT NULL,
	`returned_total` integer DEFAULT 0 NOT NULL,
	`paid_total` integer DEFAULT 0 NOT NULL,
	`refunded_total` integer DEFAULT 0 NOT NULL,
	`return_days` integer NOT NULL,
	`note` text,
	`search` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`processed_at` text,
	`packed_at` text,
	`shipped_at` text,
	`delivered_at` text,
	`cancelled_at` text,
	`returned_at` text,
	`paid_at` text,
	`refunded_at` text,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`shipping_method_id`) REFERENCES `shipping_methods`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "orders_status_check" CHECK(status IN ('new', 'processing', 'packed', 'shipped', 'delivered', 'cancelled', 'partially_returned', 'returned')),
	CONSTRAINT "orders_payment_method_check" CHECK(payment_method IN ('cash_on_delivery', 'bank_transfer', 'card')),
	CONSTRAINT "orders_payment_status_check" CHECK(payment_status IN ('unpaid', 'paid', 'partially_refunded', 'refunded'))
);
--> statement-breakpoint
CREATE INDEX `orders_customer_id_index` ON `orders` (`customer_id`);--> statement-breakpoint
ALTER TABLE `settings` ADD `return_days` integer DEFAULT 15 NOT NULL;