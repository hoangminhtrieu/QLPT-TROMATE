CREATE TABLE `contract_identity_document` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `contract_id` INTEGER NOT NULL,
  `tenant_id` INTEGER NOT NULL,
  `media_type` VARCHAR(30) NOT NULL,
  `content` MEDIUMBLOB NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `contract_identity_document_contract_id_tenant_id_idx` (`contract_id`, `tenant_id`),
  CONSTRAINT `contract_identity_document_contract_id_fkey` FOREIGN KEY (`contract_id`) REFERENCES `contract` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `contract_privacy_request` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `contract_id` INTEGER NOT NULL,
  `tenant_id` INTEGER NOT NULL,
  `reason` VARCHAR(500) NOT NULL,
  `status` ENUM('PENDING','RETAINED','DOCUMENTS_DELETED') NOT NULL DEFAULT 'PENDING',
  `basis` VARCHAR(500) NULL,
  `reviewed_by` INTEGER NULL,
  `reviewed_at` DATETIME(3) NULL,
  `deleted_count` INTEGER NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `contract_privacy_request_contract_id_tenant_id_status_idx` (`contract_id`, `tenant_id`, `status`),
  CONSTRAINT `contract_privacy_request_contract_id_fkey` FOREIGN KEY (`contract_id`) REFERENCES `contract` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
