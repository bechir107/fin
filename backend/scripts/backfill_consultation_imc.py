"""
Recalcule l'IMC pour toutes les consultations existantes en utilisant
le poids de la consultation et la taille du profil patient.

Usage :
    cd backend
    python scripts/backfill_consultation_imc.py
"""

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app
from models import db
from models.consultation import Consultation


def main():
    app = create_app()
    with app.app_context():
        updated = 0
        for c in Consultation.query.all():
            patient = c.rendez_vous.patient if c.rendez_vous else None
            taille = patient.taille if patient else None
            imc = Consultation._compute_imc(c.poids, taille)
            current = float(c.imc) if c.imc is not None else None
            if imc is not None and imc != current:
                c.imc = imc
                updated += 1
        if updated:
            db.session.commit()
        print(f'[OK] {updated} consultation(s) mise(s) a jour avec IMC calcule depuis patient.taille')


if __name__ == '__main__':
    main()
