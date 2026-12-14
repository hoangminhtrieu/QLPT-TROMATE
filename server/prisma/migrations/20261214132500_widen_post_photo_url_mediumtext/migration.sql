-- AlterTable: widen post_photo.url from TEXT (64KB) to MEDIUMTEXT (16MB) to support valid <=1.5MB base64 room photos without P2000 500 error
ALTER TABLE `post_photo` MODIFY COLUMN `url` MEDIUMTEXT NOT NULL;
