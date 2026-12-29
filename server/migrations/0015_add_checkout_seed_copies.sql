-- Read-only copies of the demo shipping methods, and the new columns of the
-- settings in their copy, as in 0004_create_seed_copies.sql. The copies have
-- the same columns in the same order as their tables.
CREATE TABLE `seed_shipping_methods` AS SELECT * FROM `shipping_methods` WHERE 0;
--> statement-breakpoint
CREATE TABLE `seed_shipping_method_translations` AS SELECT * FROM `shipping_method_translations` WHERE 0;
--> statement-breakpoint
ALTER TABLE `seed_settings` ADD `vat_rate` integer DEFAULT 2000 NOT NULL;
--> statement-breakpoint
ALTER TABLE `seed_settings` ADD `vat_number` text;
--> statement-breakpoint
ALTER TABLE `seed_settings` ADD `cash_on_delivery_active` integer DEFAULT true NOT NULL;
--> statement-breakpoint
ALTER TABLE `seed_settings` ADD `cash_on_delivery_fee` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `seed_settings` ADD `bank_transfer_active` integer DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE `seed_settings` ADD `bank_holder` text;
--> statement-breakpoint
ALTER TABLE `seed_settings` ADD `iban` text;
--> statement-breakpoint
ALTER TABLE `seed_settings` ADD `card_active` integer DEFAULT false NOT NULL;
