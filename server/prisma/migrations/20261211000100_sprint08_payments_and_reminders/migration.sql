-- Sprint 08: Payment reconciliation, reversal audit fields, and unpaid invoice reminders (non-destructive)
ALTER TABLE `payments`
  ADD COLUMN `submitted_by` INTEGER NULL,
  ADD COLUMN `note` VARCHAR(500) NULL,
  ADD COLUMN `reversed_by` INTEGER NULL,
  ADD COLUMN `reversed_at` DATETIME(3) NULL,
  ADD COLUMN `reversal_reason` VARCHAR(500) NULL;

CREATE INDEX `payments_invoice_id_status_idx` ON `payments`(`invoice_id`, `status`);
CREATE INDEX `payments_status_confirmed_at_idx` ON `payments`(`status`, `confirmed_at`);

CREATE TABLE `payment_reminder_settings` (
  `landlord_id` INTEGER NOT NULL,
  `enabled` BOOLEAN NOT NULL DEFAULT false,
  `days_before_due` INTEGER NOT NULL DEFAULT 3,
  `min_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `updated_at` DATETIME(3) NOT NULL,
  PRIMARY KEY (`landlord_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `payment_reminder_logs` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `invoice_id` INTEGER NOT NULL,
  `landlord_id` INTEGER NOT NULL,
  `period_month` VARCHAR(7) NOT NULL,
  `remaining_amount` DECIMAL(12, 2) NOT NULL,
  `sent_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `payment_reminder_logs_invoice_id_period_month_key`(`invoice_id`, `period_month`),
  INDEX `payment_reminder_logs_landlord_id_sent_at_idx`(`landlord_id`, `sent_at`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
