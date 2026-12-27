DROP INDEX `categories_parent_id_idx`;--> statement-breakpoint
ALTER TABLE `categories` ADD `position` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX `categories_parent_position_idx` ON `categories` (`parent_id`,`position`);--> statement-breakpoint
-- The categories that exist keep the order of their ids, level by level
UPDATE `categories` SET `position` = (SELECT count(*) FROM `categories` AS `earlier` WHERE `earlier`.`parent_id` IS `categories`.`parent_id` AND `earlier`.`id` < `categories`.`id`);
--> statement-breakpoint
-- The seed copy gets the same column, last, as in its table. The seed
-- script fills it in.
ALTER TABLE `seed_categories` ADD `position` integer DEFAULT 0 NOT NULL;
