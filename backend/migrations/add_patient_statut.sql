-- Run once to add a soft-delete status to patients.
-- Existing patients become 'active' by default.
ALTER TABLE `patient`
  ADD COLUMN `statut` ENUM('active', 'archived') NOT NULL DEFAULT 'active';
