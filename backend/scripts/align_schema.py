"""
Aligne la base `nutrition_db` avec les modeles SQLAlchemy.

Ce script ne supprime aucune donnee : il modifie uniquement les colonnes
qui empechent le projet de demarrer (patient.taille et patient.poids_initial
sont actuellement NOT NULL alors que les modeles les attendent nullables).

Usage :
    cd backend
    python scripts/align_schema.py
"""

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import pymysql
from config import Config


ALTER_STATEMENTS = [
    ("patient.taille -> DECIMAL(4,2) NULL",
     "ALTER TABLE `patient` MODIFY COLUMN `taille` DECIMAL(4,2) NULL"),
    ("patient.poids_initial -> DECIMAL(5,2) NULL",
     "ALTER TABLE `patient` MODIFY COLUMN `poids_initial` DECIMAL(5,2) NULL"),
]


def main():
    conn = pymysql.connect(
        host=Config.DB_HOST, port=Config.DB_PORT,
        user=Config.DB_USER, password=Config.DB_PASSWORD,
        database=Config.DB_NAME, charset='utf8mb4',
    )
    try:
        with conn.cursor() as cur:
            for label, sql in ALTER_STATEMENTS:
                cur.execute(sql)
                print(f"[OK] {label}")
        conn.commit()
        print("\n[DONE] Base alignee avec les modeles.")
    finally:
        conn.close()


if __name__ == '__main__':
    main()
