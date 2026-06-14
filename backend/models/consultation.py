from models import db


class Consultation(db.Model):
    __tablename__ = 'consultation'

    id_consultation    = db.Column(db.Integer, primary_key=True)
    id_rendez_vous     = db.Column(db.Integer, db.ForeignKey('rendez_vous.id_rendez_vous'), nullable=False)
    date_consultation  = db.Column(db.Date)
    poids              = db.Column(db.Numeric(5, 2))
    imc                = db.Column(db.Numeric(4, 1))
    glycemie           = db.Column(db.String(20))
    tension_arterielle = db.Column(db.String(20))
    diagnostic         = db.Column(db.Text)
    remarque           = db.Column(db.Text)
    fichier_stocke     = db.Column(db.String(255), nullable=True)   # uuid.ext sur disque
    fichier_nom        = db.Column(db.String(255), nullable=True)   # nom original affiché

    # `rdv.consultations` + `consultation.rendez_vous`
    rendez_vous = db.relationship('RendezVous', backref='consultations')

    @staticmethod
    def _split_tension(value):
        """'12.3/8.0' -> (12.3, 8.0). Renvoie (None, None) si non parsable."""
        if not value or '/' not in value:
            return None, None
        try:
            sys_, dia = value.split('/', 1)
            return float(sys_), float(dia)
        except (ValueError, TypeError):
            return None, None

    @staticmethod
    def _compute_imc(poids, taille):
        """IMC = poids (kg) / taille (m)^2. Retourne None si donnees invalides."""
        try:
            p = float(poids) if poids is not None else None
            t = float(taille) if taille is not None else None
            if not p or not t or t <= 0:
                return None
            return round(p / (t * t), 1)
        except (ValueError, TypeError, ZeroDivisionError):
            return None

    def to_dict(self):
        poids = float(self.poids) if self.poids is not None else None
        # Taille = celle du profil patient (la colonne taille a ete supprimee de consultation)
        patient = self.rendez_vous.patient if self.rendez_vous else None
        taille = float(patient.taille) if patient and patient.taille is not None else None
        # IMC stocke si dispo, sinon recalcule a la volee (poids consultation + taille profil patient)
        imc = float(self.imc) if self.imc is not None else self._compute_imc(poids, taille)
        sys_, dia = self._split_tension(self.tension_arterielle)
        date_iso = self.date_consultation.isoformat() if self.date_consultation else None
        try:
            glycemie = float(self.glycemie) if self.glycemie is not None else None
        except (ValueError, TypeError):
            glycemie = None
        return {
            # patient-side aliases (back-compat)
            'id': self.id_consultation,
            'date': date_iso,
            'tension': self.tension_arterielle,
            # admin-side canonical column names
            'id_consultation': self.id_consultation,
            'id_rendez_vous': self.id_rendez_vous,
            'date_consultation': date_iso,
            'tension_arterielle': self.tension_arterielle,
            # shared
            'poids': poids,
            'taille': taille,
            'imc': imc,
            'glycemie': glycemie,
            'tension_systolique': sys_,
            'tension_diastolique': dia,
            'diagnostic': self.diagnostic,
            'remarque': self.remarque,
            'fichier_nom': self.fichier_nom,
            'has_fichier': bool(self.fichier_stocke),
        }
