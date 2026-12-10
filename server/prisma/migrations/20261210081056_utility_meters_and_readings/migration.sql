-- CreateTable
CREATE TABLE `utility_meters` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `house_id` INTEGER NOT NULL,
    `room_id` INTEGER NOT NULL,
    `type` VARCHAR(10) NOT NULL,
    `meter_code` VARCHAR(60) NOT NULL,
    `billing_mode` ENUM('METERED', 'PER_PERSON') NOT NULL DEFAULT 'METERED',
    `started_at` DATE NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    `alert_threshold_pct` INTEGER NOT NULL DEFAULT 50,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `utility_meters_room_id_type_status_idx`(`room_id`, `type`, `status`),
    UNIQUE INDEX `utility_meters_house_id_meter_code_key`(`house_id`, `meter_code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `utility_readings` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `meter_id` INTEGER NOT NULL,
    `room_id` INTEGER NOT NULL,
    `period_month` VARCHAR(7) NOT NULL,
    `previous_index` DOUBLE NOT NULL,
    `current_index` DOUBLE NOT NULL,
    `consumption` DOUBLE NOT NULL,
    `is_reset` BOOLEAN NOT NULL DEFAULT false,
    `reset_reason` TEXT NULL,
    `reset_evidence` TEXT NULL,
    `recorded_by` INTEGER NOT NULL,
    `recorded_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `anomaly_flag` BOOLEAN NOT NULL DEFAULT false,
    `anomaly_detail` VARCHAR(255) NULL,

    INDEX `utility_readings_room_id_period_month_idx`(`room_id`, `period_month`),
    UNIQUE INDEX `utility_readings_meter_id_period_month_key`(`meter_id`, `period_month`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `utility_adjustments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `room_id` INTEGER NOT NULL,
    `period_month` VARCHAR(7) NOT NULL,
    `description` VARCHAR(255) NOT NULL,
    `amount` DOUBLE NOT NULL,
    `created_by` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `utility_adjustments_room_id_period_month_idx`(`room_id`, `period_month`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `utility_meters` ADD CONSTRAINT `utility_meters_house_id_fkey` FOREIGN KEY (`house_id`) REFERENCES `house`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `utility_meters` ADD CONSTRAINT `utility_meters_room_id_fkey` FOREIGN KEY (`room_id`) REFERENCES `room`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `utility_readings` ADD CONSTRAINT `utility_readings_meter_id_fkey` FOREIGN KEY (`meter_id`) REFERENCES `utility_meters`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `utility_adjustments` ADD CONSTRAINT `utility_adjustments_room_id_fkey` FOREIGN KEY (`room_id`) REFERENCES `room`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
