-- A read-only copy of the demo product images, as in
-- 0004_create_seed_copies.sql. When a migration changes the columns of
-- product_images, change its seed_ copy in the same way.
CREATE TABLE `seed_product_images` AS SELECT * FROM `product_images` WHERE 0;
