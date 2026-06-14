"""
Abandon des templates de plans alimentaires.

Supprime de la base `nutrition_db` :
  - la contrainte FK + l'index + la colonne `id_template` de `patient_meal_plan`
  - la table `meal_plan_template`

Les noms de contrainte/index sont detectes automatiquement via information_schema
(ils different selon que la base ait ete creee par SQLAlchemy ou par les scripts SQL).

Idempotent : peut etre relance sans erreur (ne fait rien si deja applique).

Usage :
    cd backend
    python scripts/drop_meal_plan_template.py
"""

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import pymysql
from config import Config


def main():
    conn = pymysql.connect(
        host=Config.DB_HOST,
        port=Config.DB_PORT,
        user=Config.DB_USER,
        password=Config.DB_PASSWORD,
        database=Config.DB_NAME,
        charset='utf8mb4',
    )
    try:
        with conn.cursor() as cur:
            db = Config.DB_NAME

            # 1) Contrainte de cle etrangere sur patient_meal_plan.id_template
            cur.execute(
                """SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
                   WHERE TABLE_SCHEMA = %s AND TABLE_NAME = 'patient_meal_plan'
                     AND COLUMN_NAME = 'id_template' AND REFERENCED_TABLE_NAME IS NOT NULL
                   LIMIT 1""",
                (db,),
            )
            row = cur.fetchone()
            if row:
                fk = row[0]
                cur.execute(f"ALTER TABLE `patient_meal_plan` DROP FOREIGN KEY `{fk}`")
                print(f"[OK] Contrainte FK supprimee : {fk}")
            else:
                print("[--] Aucune contrainte FK sur id_template (deja supprimee ?)")

            # 2) Index residuel sur id_template
            cur.execute(
                """SELECT DISTINCT INDEX_NAME FROM information_schema.STATISTICS
                   WHERE TABLE_SCHEMA = %s AND TABLE_NAME = 'patient_meal_plan'
                     AND COLUMN_NAME = 'id_template' AND INDEX_NAME <> 'PRIMARY'
                   LIMIT 1""",
                (db,),
            )
            row = cur.fetchone()
            if row:
                idx = row[0]
                cur.execute(f"ALTER TABLE `patient_meal_plan` DROP INDEX `{idx}`")
                print(f"[OK] Index supprime : {idx}")
            else:
                print("[--] Aucun index sur id_template")

            # 3) Colonne id_template
            cur.execute(
                """SELECT COLUMN_NAME FROM information_schema.COLUMNS
                   WHERE TABLE_SCHEMA = %s AND TABLE_NAME = 'patient_meal_plan'
                     AND COLUMN_NAME = 'id_template'
                   LIMIT 1""",
                (db,),
            )
            if cur.fetchone():
                cur.execute("ALTER TABLE `patient_meal_plan` DROP COLUMN `id_template`")
                print("[OK] Colonne `id_template` supprimee de patient_meal_plan")
            else:
                print("[--] Colonne id_template absente (deja supprimee ?)")

            # 4) Table des templates
            cur.execute("DROP TABLE IF EXISTS `meal_plan_template`")
            print("[OK] Table `meal_plan_template` supprimee")

        conn.commit()
        print("\n[SUCCES] Migration appliquee : les templates ont ete abandonnes.")
    finally:
        conn.close()


if __name__ == '__main__':
    main()
