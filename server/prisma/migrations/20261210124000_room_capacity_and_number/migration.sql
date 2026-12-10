ALTER TABLE `room`
  ADD COLUMN `capacity` INTEGER NULL,
  ADD UNIQUE INDEX `room_house_id_room_number_key` (`house_id`, `room_number`);
