-- Money safety migration (Sprint 07 hardening / Sprint 08 preparation). Non-destructive.
-- Follows docs/architecture/ERD.md: invoice and payment money columns are DECIMAL(12,2).
-- Run only after: (1) a verified backup and (2) `node scripts/money-migration.mjs snapshot` reports 0 preflight issues.
-- A STRICT sql_mode makes an out-of-range value fail the ALTER instead of being clamped.

ALTER TABLE `invoices`
    MODIFY `total_amount` DECIMAL(12, 2) NOT NULL,
    MODIFY `paid_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `replaces_invoice_id` INTEGER NULL;

ALTER TABLE `invoice_items`
    MODIFY `quantity` DECIMAL(12, 2) NOT NULL,
    MODIFY `unit_price` DECIMAL(12, 2) NOT NULL,
    MODIFY `amount` DECIMAL(12, 2) NOT NULL;

ALTER TABLE `payments`
    MODIFY `amount` DECIMAL(12, 2) NOT NULL;

CREATE INDEX `invoices_replaces_invoice_id_idx` ON `invoices`(`replaces_invoice_id`);

ALTER TABLE `invoices`
    ADD CONSTRAINT `invoices_replaces_invoice_id_fkey`
    FOREIGN KEY (`replaces_invoice_id`) REFERENCES `invoices`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- Database-level duplicate guard (BUSINESS_RULES: "no duplicate invoice for the same contract + period").
-- A plain UNIQUE(contract, period) would forbid the VOID -> replacement flow required by US-066/US-067, and US-061 only
-- forbids duplicates among *effective* invoices. So uniqueness applies to every status except VOID (NULL keys never collide).
CREATE UNIQUE INDEX `invoices_one_effective_per_period`
    ON `invoices` ((CASE WHEN `status` <> 'VOID' THEN CONCAT(`contract_id`, '|', `period_month`) END));
