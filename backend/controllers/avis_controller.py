"""Routes des avis patients (sous /api/avis)."""

from flask import Blueprint, request, jsonify
from middlewares.auth_middleware import require_auth
from services import avis_service

avis_bp = Blueprint('avis', __name__, url_prefix='/api/avis')


@avis_bp.post('')
@require_auth
def create():
    data = request.get_json(silent=True) or {}
    try:
        return jsonify(avis_service.create_avis(request.user_id, data)), 201
    except ValueError as e:
        return jsonify({'error': str(e)}), 400


@avis_bp.get('/mine')
@require_auth
def mine():
    return jsonify(avis_service.list_mine(request.user_id)), 200


@avis_bp.get('/public')
def public():
    """Avis publiés par le nutritionniste — accessible publiquement (page d'accueil)."""
    return jsonify(avis_service.list_public()), 200
