-- AlterTable: Add non-destructive vacancy confirmation timestamp & source on post (US-126, US-128)
ALTER TABLE `post`
  ADD COLUMN `status_confirmed_at` DATETIME(3) NULL,
  ADD COLUMN `status_confirmed_source` VARCHAR(50) NULL;

-- CreateTable: Trust Passport verification records & expiration/revocation audit (US-121, US-122, US-134)
CREATE TABLE `post_verification` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `post_id` INTEGER NOT NULL,
  `verification_type` VARCHAR(40) NOT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  `evidence_type` VARCHAR(50) NOT NULL,
  `public_summary` VARCHAR(300) NOT NULL,
  `evidence_ref` VARCHAR(500) NOT NULL,
  `verified_by` INTEGER NOT NULL,
  `verified_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `expires_at` DATETIME(3) NOT NULL,
  `revoked_by` INTEGER NULL,
  `revoked_at` DATETIME(3) NULL,
  `revoked_reason` VARCHAR(300) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,

  INDEX `post_verification_post_id_verification_type_status_idx`(`post_id`, `verification_type`, `status`),
  INDEX `post_verification_status_expires_at_idx`(`status`, `expires_at`),
  INDEX `post_verification_verified_by_verified_at_idx`(`verified_by`, `verified_at`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable: Room/Post availability confirmation log (US-126, US-128)
CREATE TABLE `post_status_confirmation` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `post_id` INTEGER NOT NULL,
  `confirmed_by` INTEGER NULL,
  `source` VARCHAR(50) NOT NULL,
  `room_status_snapshot` VARCHAR(20) NULL,
  `note` VARCHAR(300) NULL,
  `confirmed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX `post_status_confirmation_post_id_confirmed_at_idx`(`post_id`, `confirmed_at`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `post_verification` ADD CONSTRAINT `post_verification_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `post`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `post_verification` ADD CONSTRAINT `post_verification_verified_by_fkey` FOREIGN KEY (`verified_by`) REFERENCES `user`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `post_status_confirmation` ADD CONSTRAINT `post_status_confirmation_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `post`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
