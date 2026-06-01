"""
Initialise la base MySQL `nutrition_db` a partir des modeles SQLAlchemy.

Usage :
    cd backend
    python scripts/init_db.py

Etapes :
  1. Cree la base `nutrition_db` si elle n'existe pas.
  2. Cree toutes les tables (user, patient, nutritionniste, rendez_vous,
     disponibilite, consultation, notification, meal_plan_template,
     patient_meal_plan) a partir des modeles definis dans models/.
"""

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import pymysql
from config import Config
from app import create_app
from models import db
from models.user import User
from models.patient import Patient
from models.nutritionniste import Nutritionniste
from models.rendez_vous import RendezVous
from models.disponibilite import Disponibilite
from models.consultation import Consultation
from models.notification import Notification
from models.meal_plan import MealPlanTemplate, PatientMealPlan


def ensure_database():
    conn = pymysql.connect(
        host=Config.DB_HOST,
        port=Config.DB_PORT,
        user=Config.DB_USER,
        password=Config.DB_PASSWORD,
        charset='utf8mb4',
    )
    try:
        with conn.cursor() as cur:
            cur.execute(
                f"CREATE DATABASE IF NOT EXISTS `{Config.DB_NAME}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci"
            )
        conn.commit()
        print(f"[OK] Base `{Config.DB_NAME}` prete (host={Config.DB_HOST}:{Config.DB_PORT})")
    finally:
        conn.close()


def create_tables():
    app = create_app()
    with app.app_context():
        db.create_all()
        tables = sorted(db.metadata.tables.keys())
        print(f"[OK] {len(tables)} table(s) creee(s) :")
        for t in tables:
            print(f"     - {t}")


if __name__ == '__main__':
    ensure_database()
    create_tables()
