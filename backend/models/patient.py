from models import db
from datetime import date

class Patient(db.Model):
    __tablename__ = 'patient'

    id_patient        = db.Column(db.Integer, primary_key=True)
    id_user           = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    sexe              = db.Column(db.Enum('M', 'F'), nullable=True)
    adresse           = db.Column(db.String(255), nullable=True)
    taille            = db.Column(db.Numeric(4, 2), nullable=True)   # mètres (ex. 1.78)
    poids_initial     = db.Column(db.Numeric(5, 2), nullable=True)   # kg au début du suivi
    allergie          = db.Column(db.String(255), nullable=True)
    maladie_chronique = db.Column(db.String(255), nullable=True)
    objectif          = db.Column(db.String(255), nullable=True)
    ddc               = db.Column(db.Date, default=date.today)
    statut            = db.Column(db.Enum('active', 'archived'), nullable=False,
                                  default='active', server_default='active')

    @property
    def profile_complete(self):
        return all([self.sexe, self.adresse, self.objectif])

    @property
    def imc(self):
        """IMC = poids_initial (kg) / taille (m)^2, arrondi a 1 decimale."""
        if self.poids_initial is None or self.taille is None:
            return None
        try:
            t = float(self.taille)
            p = float(self.poids_initial)
            if t <= 0:
                return None
            return round(p / (t * t), 1)
        except (ValueError, TypeError, ZeroDivisionError):
            return None

    def to_dict(self):
        return {
            'id_patient': self.id_patient,
            'sexe': self.sexe,
            'adresse': self.adresse,
            'taille': float(self.taille) if self.taille is not None else None,
            'poids_initial': float(self.poids_initial) if self.poids_initial is not None else None,
            'imc': self.imc,
            'allergie': self.allergie,
            'maladie_chronique': self.maladie_chronique,
            'objectif': self.objectif,
            'ddc': self.ddc.isoformat() if self.ddc else None,
            'profile_complete': self.profile_complete,
            'statut': self.statut,
        }
