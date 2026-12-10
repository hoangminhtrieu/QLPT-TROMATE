-- Sprint 10: 1-Click Sync, Partnership Lifecycle & CTV Referral Tracking (US-091..US-100)

ALTER TABLE `house_collaborators`
    ADD COLUMN `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN `invited_by` INTEGER NULL,
    ADD COLUMN `accepted_at` DATETIME(3) NULL,
    ADD COLUMN `revoked_at` DATETIME(3) NULL;

CREATE INDEX `house_collaborators_house_id_status_idx` ON `house_collaborators`(`house_id`, `status`);

ALTER TABLE `post`
    ADD COLUMN `needs_update` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `needs_update_reason` VARCHAR(255) NULL,
    ADD COLUMN `sync_snapshot` JSON NULL,
    ADD COLUMN `referral_code` VARCHAR(40) NULL;

CREATE UNIQUE INDEX `post_referral_code_key` ON `post`(`referral_code`);

CREATE TABLE `listing_room_link` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `room_id` INTEGER NOT NULL,
    `post_id` INTEGER NOT NULL,
    `is_primary` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `listing_room_link_post_id_idx`(`post_id`),
    UNIQUE INDEX `listing_room_link_room_id_post_id_key`(`room_id`, `post_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `referral_lead` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `referral_code` VARCHAR(40) NOT NULL,
    `post_id` INTEGER NOT NULL,
    `room_id` INTEGER NULL,
    `house_id` INTEGER NOT NULL,
    `landlord_id` INTEGER NOT NULL,
    `ctv_id` INTEGER NOT NULL,
    `seeker_id` INTEGER NULL,
    `seeker_name` VARCHAR(120) NOT NULL,
    `seeker_contact` VARCHAR(120) NOT NULL,
    `note` VARCHAR(500) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'NEW',
    `commission_amount` DECIMAL(12, 2) NULL,
    `commission_status` VARCHAR(30) NOT NULL DEFAULT 'UNPAID',
    `commission_confirmed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `referral_lead_landlord_id_created_at_idx`(`landlord_id`, `created_at`),
    INDEX `referral_lead_ctv_id_created_at_idx`(`ctv_id`, `created_at`),
    INDEX `referral_lead_referral_code_idx`(`referral_code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `listing_room_link` ADD CONSTRAINT `listing_room_link_room_id_fkey` FOREIGN KEY (`room_id`) REFERENCES `room`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `listing_room_link` ADD CONSTRAINT `listing_room_link_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `post`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `referral_lead` ADD CONSTRAINT `referral_lead_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `post`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
