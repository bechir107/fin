"""
Purge des comptes dont le mot de passe n'est PAS hache (bcrypt).

Un hash bcrypt commence toujours par '$2a$', '$2b$' ou '$2y$'. Tout mot de
passe present mais ne commencant pas par '$2' est considere comme NON hache
(donnees de test / heritage) : le compte associe est alors supprime, avec
TOUTES ses donnees dependantes (patient, rendez-vous, consultations, avis,
plans alimentaires, notifications).

Les comptes Google (password = NULL) sont CONSERVES (mot de passe absent
volontairement, ce n'est pas un mot de passe en clair).

Usage :
    cd backend
    python scripts/purge_unhashed_users.py            # DRY-RUN : liste seulement
    python scripts/purge_unhashed_users.py --confirm  # supprime reellement
"""

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import pymysql
from config import Config

# Condition « mot de passe present mais NON bcrypt ».
WHERE_JOIN = "u.password IS NOT NULL AND u.password NOT LIKE '$2%'"
WHERE_USER = "password IS NOT NULL AND password NOT LIKE '$2%'"


def main():
    confirm = '--confirm' in sys.argv
    conn = pymysql.connect(
        host=Config.DB_HOST, port=Config.DB_PORT,
        user=Config.DB_USER, password=Config.DB_PASSWORD,
        database=Config.DB_NAME, charset='utf8mb4',
    )
    try:
        with conn.cursor() as cur:
            cur.execute(
                f"SELECT id, email, prenom, nom, password FROM user WHERE {WHERE_USER}"
            )
            rows = cur.fetchall()

            if not rows:
                print("[OK] Aucun compte avec mot de passe non hache. Rien a supprimer.")
                return

            print(f"[INFO] {len(rows)} compte(s) avec mot de passe NON hache :")
            for r in rows:
                pw = r[4] or ''
                preview = pw[:12] + ('...' if len(pw) > 12 else '')
                print(f"   - id={r[0]:<4} {r[2]} {r[3]} <{r[1]}>  password='{preview}'")

            if not confirm:
                print("\n[DRY-RUN] Aucune suppression effectuee.")
                print("Relance avec --confirm pour supprimer ces comptes ET leurs donnees liees.")
                return

            # Suppression dans l'ordre des dependances (les FK ne sont pas
            # forcement en ON DELETE CASCADE selon la creation de la base).
            statements = [
                f"DELETE c FROM consultation c "
                f"JOIN rendez_vous r ON c.id_rendez_vous = r.id_rendez_vous "
                f"JOIN patient p ON r.id_patient = p.id_patient "
                f"JOIN user u ON p.id_user = u.id WHERE {WHERE_JOIN}",

                f"DELETE r FROM rendez_vous r "
                f"JOIN patient p ON r.id_patient = p.id_patient "
                f"JOIN user u ON p.id_user = u.id WHERE {WHERE_JOIN}",

                f"DELETE a FROM avis a "
                f"JOIN patient p ON a.id_patient = p.id_patient "
                f"JOIN user u ON p.id_user = u.id WHERE {WHERE_JOIN}",

                f"DELETE pm FROM patient_meal_plan pm "
                f"JOIN patient p ON pm.id_patient = p.id_patient "
                f"JOIN user u ON p.id_user = u.id WHERE {WHERE_JOIN}",

                f"DELETE n FROM notification n "
                f"JOIN user u ON n.id_user = u.id WHERE {WHERE_JOIN}",

                f"DELETE p FROM patient p "
                f"JOIN user u ON p.id_user = u.id WHERE {WHERE_JOIN}",

                f"DELETE nu FROM nutritionniste nu "
                f"JOIN user u ON nu.id_user = u.id WHERE {WHERE_JOIN}",

                f"DELETE FROM user WHERE {WHERE_USER}",
            ]
            total = 0
            for sql in statements:
                total += cur.execute(sql)
            conn.commit()
            print(f"\n[SUCCES] {len(rows)} compte(s) supprime(s) "
                  f"({total} ligne(s) au total, dependances comprises).")
    finally:
        conn.close()


if __name__ == '__main__':
    main()
