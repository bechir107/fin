"""Service des avis patients (notes + commentaires)."""

from models import db
from models.avis import Avis
from models.patient import Patient
from models.nutritionniste import Nutritionniste
from services import notification_service


def _patient_for_user(user_id):
    return Patient.query.filter_by(id_user=user_id).first()


def create_avis(user_id, data: dict) -> dict:
    patient = _patient_for_user(user_id)
    if not patient:
        raise ValueError('Profil patient introuvable')

    try:
        note = int(data.get('note'))
    except (TypeError, ValueError):
        raise ValueError('Note invalide')
    if note < 1 or note > 5:
        raise ValueError('La note doit être comprise entre 1 et 5.')

    commentaire = (data.get('commentaire') or '').strip() or None

    avis = Avis(id_patient=patient.id_patient, note=note, commentaire=commentaire)
    db.session.add(avis)
    db.session.commit()

    # Notifie le nutritionniste qu'un nouvel avis est disponible
    nutri = Nutritionniste.query.first()
    if nutri:
        u = patient.user
        nom = f"{u.prenom} {u.nom}".strip() if u else 'Un patient'
        notification_service.create(
            nutri.id_user, 'Nouvel avis patient',
            f"{nom} a laissé un avis ({note}/5).",
            'info', '/admin/avis')

    return avis.to_dict()


def list_mine(user_id) -> list:
    patient = _patient_for_user(user_id)
    if not patient:
        return []
    rows = Avis.query.filter_by(id_patient=patient.id_patient)\
        .order_by(Avis.created_at.desc()).all()
    return [a.to_dict() for a in rows]


def list_all() -> list:
    rows = Avis.query.order_by(Avis.created_at.desc()).all()
    return [a.to_dict(with_patient=True) for a in rows]


def set_display(id_avis: int, affiche: bool) -> dict:
    a = Avis.query.get(id_avis)
    if not a:
        raise ValueError('Avis introuvable')
    a.affiche = bool(affiche)
    db.session.commit()
    return a.to_dict(with_patient=True)


def list_public() -> list:
    rows = Avis.query.filter_by(affiche=True)\
        .order_by(Avis.created_at.desc()).all()
    return [a.to_dict(with_patient=True) for a in rows]
