-- Additive tables for ViewingAppointment (Hoang Minh Trieu) and HouseAnnouncement (Nguyen Gia Sinh)
CREATE TABLE `viewing_appointment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `post_id` INTEGER NOT NULL,
    `seeker_id` INTEGER NOT NULL,
    `owner_id` INTEGER NOT NULL,
    `scheduled_at` DATETIME(3) NOT NULL,
    `contact_phone` VARCHAR(20) NOT NULL,
    `note` VARCHAR(500) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `owner_reply` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `viewing_appointment_seeker_id_scheduled_at_idx`(`seeker_id`, `scheduled_at`),
    INDEX `viewing_appointment_owner_id_status_scheduled_at_idx`(`owner_id`, `status`, `scheduled_at`),
    INDEX `viewing_appointment_post_id_idx`(`post_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `house_announcement` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `house_id` INTEGER NOT NULL,
    `author_id` INTEGER NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `content` TEXT NOT NULL,
    `priority` VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
    `is_pinned` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `house_announcement_house_id_is_pinned_created_at_idx`(`house_id`, `is_pinned`, `created_at`),
    INDEX `house_announcement_author_id_idx`(`author_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `viewing_appointment` ADD CONSTRAINT `viewing_appointment_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `post`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `viewing_appointment` ADD CONSTRAINT `viewing_appointment_seeker_id_fkey` FOREIGN KEY (`seeker_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `house_announcement` ADD CONSTRAINT `house_announcement_house_id_fkey` FOREIGN KEY (`house_id`) REFERENCES `house`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `house_announcement` ADD CONSTRAINT `house_announcement_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
