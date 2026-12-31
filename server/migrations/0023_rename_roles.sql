-- The employee is now the moderator, and the guest the accountant. The roles
-- are in a check, which SQLite can only change in a new table.
--
-- D1 keeps the foreign keys on, so dropping the old table ends all sessions
-- and takes the user out of the history of the orders. This keeps who it was.
CREATE TABLE `__event_users` AS SELECT `id`, `user_id` FROM `order_events` WHERE `user_id` IS NOT NULL;--> statement-breakpoint
CREATE TABLE `__new_users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`address` text,
	`phone` text,
	`role` text NOT NULL,
	`avatar` text,
	`is_active` integer DEFAULT true NOT NULL,
	`is_default` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	CONSTRAINT "users_role_check" CHECK(role IN ('administrator', 'manager', 'moderator', 'accountant'))
);
--> statement-breakpoint
INSERT INTO `__new_users`("id", "email", "password_hash", "first_name", "last_name", "address", "phone", "role", "avatar", "is_active", "is_default", "created_at", "updated_at") SELECT "id", "email", "password_hash", "first_name", "last_name", "address", "phone", CASE "role" WHEN 'employee' THEN 'moderator' WHEN 'guest' THEN 'accountant' ELSE "role" END, "avatar", "is_active", "is_default", "created_at", "updated_at" FROM `users`;--> statement-breakpoint
DROP TABLE `users`;--> statement-breakpoint
ALTER TABLE `__new_users` RENAME TO `users`;--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
UPDATE `order_events` SET `user_id` = `kept`.`user_id` FROM `__event_users` AS `kept` WHERE `kept`.`id` = `order_events`.`id`;--> statement-breakpoint
DROP TABLE `__event_users`;--> statement-breakpoint
-- The same in the seed_ copy. The seed script fills in the new emails.
UPDATE `seed_users` SET `role` = CASE `role` WHEN 'employee' THEN 'moderator' WHEN 'guest' THEN 'accountant' ELSE `role` END;
