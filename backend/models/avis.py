from models import db
from datetime import datetime


class Avis(db.Model):
    __tablename__ = 'avis'

    id_avis     = db.Column(db.Integer, primary_key=True)
    id_patient  = db.Column(db.Integer, db.ForeignKey('patient.id_patient'), nullable=False)
    note        = db.Column(db.Integer, nullable=False)          # 1 à 5 étoiles
    commentaire = db.Column(db.Text, nullable=True)
    affiche     = db.Column(db.Boolean, nullable=False, default=False, server_default='0')
    created_at  = db.Column(db.DateTime, default=datetime.utcnow)

    patient = db.relationship('Patient', backref='avis')

    def to_dict(self, with_patient=False):
        d = {
            'id_avis': self.id_avis,
            'id_patient': self.id_patient,
            'note': self.note,
            'commentaire': self.commentaire,
            'affiche': bool(self.affiche),
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }
        if with_patient:
            u = self.patient.user if self.patient else None
            d['patient'] = {
                'prenom': u.prenom if u else '',
                'nom': u.nom if u else '',
                'email': u.email if u else '',
            }
        return d
