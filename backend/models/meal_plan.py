from models import db
from datetime import datetime


class PatientMealPlan(db.Model):
    """Plan alimentaire affecte a un patient (genere par l'IA ou saisi a la main)."""
    __tablename__ = 'patient_meal_plan'

    id          = db.Column(db.Integer, primary_key=True)
    id_patient  = db.Column(db.Integer, db.ForeignKey('patient.id_patient'), nullable=False)
    nom         = db.Column(db.String(150))
    date_debut  = db.Column(db.Date)
    date_fin    = db.Column(db.Date)
    contenu     = db.Column(db.Text)   # JSON
    notes       = db.Column(db.Text)
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)

    patient = db.relationship('Patient', backref='meal_plans')

    def to_dict(self):
        import json
        try:
            contenu = json.loads(self.contenu) if self.contenu else {}
        except (ValueError, TypeError):
            contenu = {}
        return {
            'id': self.id,
            'id_patient': self.id_patient,
            'nom': self.nom,
            'date_debut': self.date_debut.isoformat() if self.date_debut else None,
            'date_fin': self.date_fin.isoformat() if self.date_fin else None,
            'contenu': contenu,
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }
