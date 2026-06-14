-- Ajoute 2 colonnes de fichier sur la table consultation existante.
ALTER TABLE consultation
  ADD COLUMN fichier_stocke VARCHAR(255) NULL,
  ADD COLUMN fichier_nom    VARCHAR(255) NULL;
