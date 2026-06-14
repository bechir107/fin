import re
import traceback
from flask import Flask, jsonify
from flask_cors import CORS
from flask_bcrypt import Bcrypt
from config import Config
from models import db
from models.user import User
from models.patient import Patient
from models.nutritionniste import Nutritionniste
from models.rendez_vous import RendezVous
from models.disponibilite import Disponibilite
from models.consultation import Consultation
from models.avis import Avis
from controllers.auth_controller import auth_bp, init_oauth
from controllers.chatbot_controller import chatbot_bp
from controllers.appointment_controller import appointment_bp
from controllers.consultation_controller import consultation_bp
from controllers.admin_controller import admin_bp
from controllers.notification_controller import notification_bp
from controllers.avis_controller import avis_bp
from services.auth_service import bcrypt
from services.email_service import mail
from services.reminder_service import start_scheduler

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    app.secret_key = app.config['SECRET_KEY']
    # Limite globale upload : 11 Mo (legerement au-dessus du max par fichier)
    app.config['MAX_CONTENT_LENGTH'] = 11 * 1024 * 1024

    db.init_app(app)
    bcrypt.init_app(app)
    mail.init_app(app)

    # Origines autorisees :
    #  - FRONTEND_URL (config) accepte une CSV : "http://a, http://b"
    #  - Plus une regex qui autorise tout LAN privé (localhost / 192.168.x.x /
    #    10.x.x.x / 172.16-31.x.x) sur n'importe quel port — pratique pour
    #    tester l'app depuis un mobile en WiFi local.
    raw = app.config.get('FRONTEND_URL') or 'http://localhost:4200'
    explicit_origins = [o.strip() for o in raw.split(',') if o.strip()]
    lan_regex = re.compile(
        r'^http://('
        r'localhost|127\.0\.0\.1|'
        r'192\.168\.\d{1,3}\.\d{1,3}|'
        r'10\.\d{1,3}\.\d{1,3}\.\d{1,3}|'
        r'172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}'
        r')(:\d+)?$'
    )

    CORS(app, resources={r'/api/*': {
        'origins': explicit_origins + [lan_regex],
        'supports_credentials': True,
    }})

    # ── Garantir les headers CORS même sur les erreurs 4xx/5xx ──────────────
    # Flask-CORS ne les ajoute pas nativement aux réponses d'erreur.
    @app.after_request
    def add_cors_on_error(response):
        origin = None
        try:
            from flask import request as _req
            origin = _req.headers.get('Origin', '')
        except Exception:
            pass
        if origin and (
            origin in explicit_origins or lan_regex.match(origin)
        ):
            response.headers['Access-Control-Allow-Origin'] = origin
            response.headers['Access-Control-Allow-Credentials'] = 'true'
            response.headers['Access-Control-Allow-Headers'] = \
                'Content-Type, Authorization'
            response.headers['Access-Control-Allow-Methods'] = \
                'GET, POST, PUT, PATCH, DELETE, OPTIONS'
        return response

    # ── Handler 500 : retourne du JSON + log la vraie exception ─────────────
    @app.errorhandler(500)
    def handle_500(exc):
        app.logger.error('500 error:\n' + traceback.format_exc())
        return jsonify({'error': 'Erreur serveur interne. Consultez les logs Flask.'}), 500

    # ── Handler 413 : fichier trop grand ────────────────────────────────────
    @app.errorhandler(413)
    def handle_413(exc):
        return jsonify({'error': 'Fichier trop volumineux (max 11 Mo).'}), 413

    init_oauth(app)

    app.register_blueprint(auth_bp)
    app.register_blueprint(chatbot_bp)
    app.register_blueprint(appointment_bp)
    app.register_blueprint(consultation_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(notification_bp)
    app.register_blueprint(avis_bp)

    # Rappel automatique 24h avant chaque RDV confirme
    start_scheduler(app)

    return app


app = create_app()

if __name__ == '__main__':
    # host='0.0.0.0' : ecoute sur toutes les interfaces (LAN + localhost)
    # pour autoriser un acces depuis un autre appareil du meme reseau (iPhone, etc.)
    # threaded=True : evite qu'une requete lente (ex. envoi e-mail) ne bloque tout le serveur
    app.run(debug=True, host='0.0.0.0', port=5000, threaded=True)
