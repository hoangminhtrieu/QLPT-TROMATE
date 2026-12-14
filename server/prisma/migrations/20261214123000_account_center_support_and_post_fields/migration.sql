-- AlterTable: add optional video & listing contact override fields on post
ALTER TABLE `post`
  ADD COLUMN `video_url` VARCHAR(500) NULL,
  ADD COLUMN `contact_name` VARCHAR(100) NULL,
  ADD COLUMN `contact_phone` VARCHAR(20) NULL;

-- CreateTable: support_ticket for Multi-Role Account Center Support
CREATE TABLE `support_ticket` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `role_context` VARCHAR(30) NOT NULL DEFAULT 'SEEKER',
    `category` VARCHAR(40) NOT NULL DEFAULT 'GENERAL',
    `subject` VARCHAR(180) NOT NULL,
    `message` TEXT NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    `admin_reply` VARCHAR(1000) NULL,
    `handled_by` INTEGER NULL,
    `resolved_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `support_ticket_user_id_created_at_idx`(`user_id`, `created_at`),
    INDEX `support_ticket_status_created_at_idx`(`status`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `support_ticket` ADD CONSTRAINT `support_ticket_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
