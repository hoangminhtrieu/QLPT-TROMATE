-- Phase 1 (US-123, US-124, US-130): Optional disclosed lease cost & term fields on Marketplace posts
ALTER TABLE `post`
    ADD COLUMN `deposit_amount` DECIMAL(12, 2) NULL,
    ADD COLUMN `min_lease_months` INTEGER NULL,
    ADD COLUMN `notice_days` INTEGER NULL;
