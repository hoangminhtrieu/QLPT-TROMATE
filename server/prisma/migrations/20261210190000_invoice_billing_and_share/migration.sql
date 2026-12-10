-- AlterTable
ALTER TABLE `invoice_items` ADD COLUMN `item_type` VARCHAR(20) NOT NULL DEFAULT 'OTHER';

-- AlterTable
ALTER TABLE `invoices` ADD COLUMN `invoice_code` VARCHAR(40) NOT NULL,
    ADD COLUMN `period_month` VARCHAR(7) NOT NULL,
    ADD COLUMN `voided_at` DATETIME(3) NULL,
    ADD COLUMN `voided_by` INTEGER NULL;

-- CreateIndex
CREATE INDEX `invoices_contract_id_period_month_idx` ON `invoices`(`contract_id`, `period_month`);

-- DropIndex
DROP INDEX `invoices_contract_id_period_start_period_end_key` ON `invoices`;

-- CreateTable
CREATE TABLE `invoice_share_tokens` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `invoice_id` INTEGER NOT NULL,
    `token_hash` VARCHAR(64) NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `revoked_at` DATETIME(3) NULL,
    `created_by` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `invoice_share_tokens_token_hash_key`(`token_hash`),
    INDEX `invoice_share_tokens_invoice_id_idx`(`invoice_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `invoices_invoice_code_key` ON `invoices`(`invoice_code`);

-- AddForeignKey
ALTER TABLE `invoice_items` ADD CONSTRAINT `invoice_items_invoice_id_fkey` FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_share_tokens` ADD CONSTRAINT `invoice_share_tokens_invoice_id_fkey` FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
