ALTER TABLE `room` ADD COLUMN `inventory` JSON NULL;

CREATE TABLE `room_photo` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `room_id` INTEGER NOT NULL,
  `content_type` VARCHAR(30) NOT NULL,
  `content` MEDIUMBLOB NOT NULL,
  `position` INTEGER NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `room_photo_room_id_position_idx` (`room_id`, `position`),
  CONSTRAINT `room_photo_room_id_fkey` FOREIGN KEY (`room_id`) REFERENCES `room` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `room_handover` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `room_id` INTEGER NOT NULL,
  `handover_on` DATE NOT NULL,
  `confirmed_by` VARCHAR(100) NOT NULL,
  `inventory` JSON NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `room_handover_room_id_handover_on_idx` (`room_id`, `handover_on`),
  CONSTRAINT `room_handover_room_id_fkey` FOREIGN KEY (`room_id`) REFERENCES `room` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
