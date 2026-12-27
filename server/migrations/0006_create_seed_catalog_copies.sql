-- Custom SQL migration file, put your code below! --
-- Read-only copies of the languages and categories demo data, as in
-- 0004_create_seed_copies.sql. When a migration changes the columns of one
-- of these tables, change its seed_ copy in the same way.
CREATE TABLE `seed_languages` AS SELECT * FROM `languages` WHERE 0;
--> statement-breakpoint
CREATE TABLE `seed_categories` AS SELECT * FROM `categories` WHERE 0;
--> statement-breakpoint
CREATE TABLE `seed_category_translations` AS SELECT * FROM `category_translations` WHERE 0;
