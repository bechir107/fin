-- Ajoute la colonne rappel_envoye sur la table rendez_vous.
-- A executer une fois sur la base existante (sinon la DB sera desync avec le modele).
--
-- Usage MySQL :
--   mysql -u root -p nutrition_db < backend/migrations/add_rappel_envoye.sql

ALTER TABLE rendez_vous
ADD COLUMN rappel_envoye BOOLEAN NOT NULL DEFAULT FALSE
  COMMENT 'TRUE quand l email de rappel J-24h a deja ete envoye';
