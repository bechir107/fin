from flask import Blueprint, request, jsonify
from flask import send_file
from services import consultation_service
from services import admin_service
from middlewares.auth_middleware import require_auth

consultation_bp = Blueprint('consultation', __name__, url_prefix='/api/consultations')


@consultation_bp.get('')
@require_auth
def my_consultations():
    try:
        return jsonify({'consultations': consultation_service.list_for_user(request.user_id)}), 200
    except ValueError as e:
        return jsonify({'error': str(e)}), 400


@consultation_bp.get('/<int:id_c>/fichier')
@require_auth
def download_fichier_patient(id_c):
    """Le patient telecharge le fichier attache a sa propre consultation."""
    try:
        # Verifier que la consultation appartient bien au patient connecte
        consultations = consultation_service.list_for_user(request.user_id)
        ids = [c['id'] for c in consultations]
        if id_c not in ids:
            return jsonify({'error': 'Acces refuse'}), 403
        path, nom = admin_service.get_consultation_file_path(id_c)
        return send_file(path, as_attachment=True, download_name=nom)
    except ValueError as e:
        return jsonify({'error': str(e)}), 404
