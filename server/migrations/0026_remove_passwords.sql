-- No one signs in with a password in this demo, and hashing one does not fit
-- in the CPU time of the free plan
ALTER TABLE `users` DROP COLUMN `password_hash`;--> statement-breakpoint
-- The copy for the nightly restore keeps the same columns
ALTER TABLE `seed_users` DROP COLUMN `password_hash`;
