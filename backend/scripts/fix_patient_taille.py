"""
Nettoie les valeurs aberrantes de patient.taille / poids_initial :
- taille = 0  ->  NULL (empeche division par zero)
- poids_initial < 0  ->  NULL
- taille > 3  ->  divise par 100 (saisie en cm au lieu de m)

Puis recalcule l'IMC des consultations existantes.

Usage :
    cd backend
    python scripts/fix_patient_taille.py
"""

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app
from models import db
from models.patient import Patient
from models.consultation import Consultation


def main():
    app = create_app()
    with app.app_context():
        fixed = 0
        for p in Patient.query.all():
            changed = False
            if p.taille is not None:
                t = float(p.taille)
                if t == 0:
                    p.taille = None
                    changed = True
                elif t > 3:  # saisie probablement en cm
                    p.taille = round(t / 100, 2)
                    changed = True
            if p.poids_initial is not None and float(p.poids_initial) <= 0:
                p.poids_initial = None
                changed = True
            if changed:
                fixed += 1
        if fixed:
            db.session.commit()
        print(f'[OK] {fixed} profil(s) patient corrige(s)')

        # Recalcul IMC consultations
        updated = 0
        for c in Consultation.query.all():
            patient = c.rendez_vous.patient if c.rendez_vous else None
            taille = patient.taille if patient else None
            new_imc = Consultation._compute_imc(c.poids, taille)
            current = float(c.imc) if c.imc is not None else None
            if new_imc != current:
                c.imc = new_imc
                updated += 1
        if updated:
            db.session.commit()
        print(f'[OK] {updated} consultation(s) recalculee(s) avec nouvel IMC')


if __name__ == '__main__':
    main()
