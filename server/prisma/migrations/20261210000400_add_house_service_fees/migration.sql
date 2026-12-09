CREATE TABLE service_fee (
  id INTEGER NOT NULL AUTO_INCREMENT,
  house_id INTEGER NOT NULL,
  name VARCHAR(100) NOT NULL,
  unit ENUM('HOUSE', 'ROOM', 'PERSON') NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  effective_from DATE NOT NULL,
  effective_to DATE NOT NULL,
  PRIMARY KEY (id),
  INDEX service_fee_house_id_name_effective_from_idx (house_id, name, effective_from),
  CONSTRAINT service_fee_house_id_fkey FOREIGN KEY (house_id) REFERENCES house(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
