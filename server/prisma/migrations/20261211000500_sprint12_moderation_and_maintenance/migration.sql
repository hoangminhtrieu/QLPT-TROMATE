-- Sprint 12: Moderation queue, author notifications, maintenance tickets (US-111..US-120)

ALTER TABLE `post_report`
    ADD COLUMN `severity` VARCHAR(10) NOT NULL DEFAULT 'MEDIUM',
    ADD COLUMN `moderator_id` INTEGER NULL,
    ADD COLUMN `moderated_at` DATETIME(3) NULL,
    ADD COLUMN `resolution` VARCHAR(500) NULL;

ALTER TABLE `post`
    ADD COLUMN `moderation_reason` VARCHAR(500) NULL;

CREATE TABLE `notification` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `type` VARCHAR(40) NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `body` VARCHAR(500) NOT NULL,
    `link_url` VARCHAR(255) NULL,
    `post_id` INTEGER NULL,
    `read_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `notification_user_id_read_at_created_at_idx`(`user_id`, `read_at`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `maintenance_request` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `contract_id` INTEGER NOT NULL,
    `room_id` INTEGER NOT NULL,
    `tenant_id` INTEGER NOT NULL,
    `description` VARCHAR(1000) NOT NULL,
    `photos` JSON NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    `handled_by` INTEGER NULL,
    `resolution_note` VARCHAR(500) NULL,
    `resolved_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `maintenance_request_contract_id_status_idx`(`contract_id`, `status`),
    INDEX `maintenance_request_tenant_id_created_at_idx`(`tenant_id`, `created_at`),
    INDEX `maintenance_request_room_id_status_idx`(`room_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `maintenance_request` ADD CONSTRAINT `maintenance_request_contract_id_fkey` FOREIGN KEY (`contract_id`) REFERENCES `contract`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
