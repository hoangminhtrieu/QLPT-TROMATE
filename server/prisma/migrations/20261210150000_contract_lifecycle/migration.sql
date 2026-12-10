ALTER TABLE `contract`
  ADD COLUMN `ended_on` DATE NULL,
  ADD COLUMN `end_reason` VARCHAR(500) NULL,
  ADD COLUMN `handover_id` INTEGER NULL,
  ADD UNIQUE INDEX `contract_handover_id_key` (`handover_id`),
  ADD INDEX `contract_room_id_status_start_date_end_date_idx` (`room_id`, `status`, `start_date`, `end_date`),
  ADD INDEX `contract_landlord_id_status_end_date_idx` (`landlord_id`, `status`, `end_date`),
  ADD CONSTRAINT `contract_handover_id_fkey` FOREIGN KEY (`handover_id`) REFERENCES `room_handover` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE `contract_occupant` (
  `contract_id` INTEGER NOT NULL,
  `tenant_id` INTEGER NOT NULL,
  PRIMARY KEY (`contract_id`, `tenant_id`),
  INDEX `contract_occupant_tenant_id_idx` (`tenant_id`),
  CONSTRAINT `contract_occupant_contract_id_fkey` FOREIGN KEY (`contract_id`) REFERENCES `contract` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `contract_renewal` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `contract_id` INTEGER NOT NULL,
  `previous_start` DATE NOT NULL,
  `previous_end` DATE NOT NULL,
  `renewed_until` DATE NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `contract_renewal_contract_id_id_idx` (`contract_id`, `id`),
  CONSTRAINT `contract_renewal_contract_id_fkey` FOREIGN KEY (`contract_id`) REFERENCES `contract` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `contract_deposit_entry` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `contract_id` INTEGER NOT NULL,
  `kind` ENUM('RECEIPT','REFUND') NOT NULL,
  `amount` DECIMAL(15,0) NOT NULL,
  `occurred_on` DATE NOT NULL,
  `voucher` VARCHAR(100) NOT NULL,
  `confirmed_by` VARCHAR(100) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `contract_deposit_entry_contract_id_kind_voucher_key` (`contract_id`, `kind`, `voucher`),
  CONSTRAINT `contract_deposit_entry_contract_id_fkey` FOREIGN KEY (`contract_id`) REFERENCES `contract` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `contract_alert_setting` (
  `landlord_id` INTEGER NOT NULL,
  `days` INTEGER NOT NULL,
  PRIMARY KEY (`landlord_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `contract_alert_dismissal` (
  `contract_id` INTEGER NOT NULL,
  `end_date` DATE NOT NULL,
  PRIMARY KEY (`contract_id`, `end_date`),
  CONSTRAINT `contract_alert_dismissal_contract_id_fkey` FOREIGN KEY (`contract_id`) REFERENCES `contract` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
