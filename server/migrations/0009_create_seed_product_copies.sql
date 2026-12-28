-- Custom SQL migration file, put your code below! --
-- Read-only copies of the products demo data, as in
-- 0004_create_seed_copies.sql. When a migration changes the columns of one
-- of these tables, change its seed_ copy in the same way.
CREATE TABLE `seed_products` AS SELECT * FROM `products` WHERE 0;
--> statement-breakpoint
CREATE TABLE `seed_product_translations` AS SELECT * FROM `product_translations` WHERE 0;
--> statement-breakpoint
CREATE TABLE `seed_product_subcategories` AS SELECT * FROM `product_subcategories` WHERE 0;
--> statement-breakpoint
CREATE TABLE `seed_product_variants` AS SELECT * FROM `product_variants` WHERE 0;
