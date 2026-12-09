CREATE TABLE utility_rate (
  id INTEGER NOT NULL AUTO_INCREMENT,
  house_id INTEGER NOT NULL,
  type VARCHAR(10) NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  effective_from DATE NOT NULL,
  PRIMARY KEY (id),
  UNIQUE INDEX utility_rate_house_id_type_effective_from_key (house_id, type, effective_from),
  CONSTRAINT utility_rate_house_id_fkey FOREIGN KEY (house_id) REFERENCES house(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
