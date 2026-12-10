-- ROLLBACK for 20261210213000_money_decimal_and_replacement. NOT applied automatically.
-- Use only if the migration must be undone and no replacement invoices have been created yet
-- (rows with replaces_invoice_id set would lose their link). Prefer restoring the verified backup if data was written after migrating.
-- After running, tell Prisma: npx prisma migrate resolve --rolled-back 20261210213000_money_decimal_and_replacement
DROP INDEX `invoices_one_effective_per_period` ON `invoices`;
ALTER TABLE `invoices` DROP FOREIGN KEY `invoices_replaces_invoice_id_fkey`;
DROP INDEX `invoices_replaces_invoice_id_idx` ON `invoices`;
ALTER TABLE `invoices`
    DROP COLUMN `replaces_invoice_id`,
    MODIFY `total_amount` DOUBLE NOT NULL,
    MODIFY `paid_amount` DOUBLE NOT NULL DEFAULT 0;
ALTER TABLE `invoice_items`
    MODIFY `quantity` DOUBLE NOT NULL,
    MODIFY `unit_price` DOUBLE NOT NULL,
    MODIFY `amount` DOUBLE NOT NULL;
ALTER TABLE `payments` MODIFY `amount` FLOAT NOT NULL;
