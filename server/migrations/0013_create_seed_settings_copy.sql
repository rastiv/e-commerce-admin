-- A read-only copy of the demo shop's settings, as in
-- 0004_create_seed_copies.sql. When a migration changes the columns of
-- settings, change its seed_ copy in the same way.
CREATE TABLE `seed_settings` AS SELECT * FROM `settings` WHERE 0;
