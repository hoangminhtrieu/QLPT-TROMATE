-- Additive non-destructive Demo Mode flag for HCMC sample houses and listings
ALTER TABLE `house` ADD COLUMN `is_demo` BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX `house_is_demo_idx` ON `house`(`is_demo`);

ALTER TABLE `post` ADD COLUMN `is_demo` BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX `post_is_demo_status_moderation_status_idx` ON `post`(`is_demo`, `status`, `moderation_status`);
