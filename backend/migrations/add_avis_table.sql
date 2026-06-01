-- Run once to add the patient reviews (avis) table.
CREATE TABLE IF NOT EXISTS `avis` (
  `id_avis`     INT AUTO_INCREMENT PRIMARY KEY,
  `id_patient`  INT NOT NULL,
  `note`        INT NOT NULL,
  `commentaire` TEXT NULL,
  `affiche`     TINYINT(1) NOT NULL DEFAULT 0,
  `created_at`  DATETIME NULL,
  CONSTRAINT `fk_avis_patient` FOREIGN KEY (`id_patient`)
    REFERENCES `patient` (`id_patient`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
