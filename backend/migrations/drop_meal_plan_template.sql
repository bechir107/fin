-- ============================================================
--  Migration : abandon des templates de plans alimentaires
--
--  Supprime :
--    - la contrainte FK + l'index + la colonne `id_template`
--      de la table `patient_meal_plan`
--    - la table `meal_plan_template`
--
--  Les noms de contrainte/index sont détectés automatiquement
--  (ils diffèrent selon que la base ait été créée par SQLAlchemy
--   db.create_all() ou par les scripts SQL).
--
--  Exécution :
--    mysql -u root -p -h 127.0.0.1 nutrition_db < backend/migrations/drop_meal_plan_template.sql
--  ou, plus simple, via le script Python :
--    python backend/scripts/drop_meal_plan_template.py
-- ============================================================

-- 1) Supprimer la contrainte de clé étrangère (nom auto-détecté)
SET @fk := (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'patient_meal_plan'
              AND COLUMN_NAME = 'id_template' AND REFERENCED_TABLE_NAME IS NOT NULL
            LIMIT 1);
SET @sql := IF(@fk IS NOT NULL,
               CONCAT('ALTER TABLE `patient_meal_plan` DROP FOREIGN KEY `', @fk, '`'),
               'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 2) Supprimer l'index résiduel sur id_template (nom auto-détecté)
SET @idx := (SELECT INDEX_NAME FROM information_schema.STATISTICS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'patient_meal_plan'
               AND COLUMN_NAME = 'id_template' AND INDEX_NAME <> 'PRIMARY'
             LIMIT 1);
SET @sql := IF(@idx IS NOT NULL,
               CONCAT('ALTER TABLE `patient_meal_plan` DROP INDEX `', @idx, '`'),
               'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 3) Supprimer la colonne id_template si elle existe encore
SET @col := (SELECT COLUMN_NAME FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'patient_meal_plan'
               AND COLUMN_NAME = 'id_template'
             LIMIT 1);
SET @sql := IF(@col IS NOT NULL,
               'ALTER TABLE `patient_meal_plan` DROP COLUMN `id_template`',
               'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 4) Supprimer la table des templates
DROP TABLE IF EXISTS `meal_plan_template`;
