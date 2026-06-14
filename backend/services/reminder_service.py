"""Service de rappel automatique des rendez-vous.

Tous les `INTERVAL_MINUTES`, on cherche les rendez-vous confirmes qui auront lieu
dans une fenetre [now+23h, now+25h] et on envoie un email de rappel. Le flag
`rappel_envoye` evite les doublons.

Resilient :
  - Si MAIL_USERNAME n'est pas configure, send_rdv_rappel logge au lieu d'envoyer.
  - Toute exception sur un RDV n'arrete pas la boucle pour les autres.
  - Le scheduler ne demarre pas deux fois sous Flask debug (verifie WERKZEUG_RUN_MAIN).
"""

from __future__ import annotations
import os
from datetime import datetime, timedelta

from apscheduler.schedulers.background import BackgroundScheduler
from sqlalchemy import and_

from models import db
from models.rendez_vous import RendezVous
from models.patient import Patient
from models.user import User
from services import email_service
from services import notification_service


# Frequence du check. Toutes les heures suffit (la fenetre est de 2h).
INTERVAL_MINUTES = 60

# Plage horaire autour de J-24h pour capturer les RDV.
WINDOW_HOURS_MIN = 23
WINDOW_HOURS_MAX = 25


def _send_pending_reminders(app):
    """Logique principale : interroge la DB et envoie les rappels manquants."""
    with app.app_context():
        now = datetime.now()
        window_start = now + timedelta(hours=WINDOW_HOURS_MIN)
        window_end = now + timedelta(hours=WINDOW_HOURS_MAX)

        # On filtre d'abord en SQL sur la date pour reduire le scan,
        # puis en Python sur l'heure precise (date+heure n'est pas une seule colonne).
        candidates = (RendezVous.query
                      .filter(and_(
                          RendezVous.statut == 'confirme',
                          RendezVous.rappel_envoye == False,  # noqa: E712
                          RendezVous.date_rendez_vous >= window_start.date(),
                          RendezVous.date_rendez_vous <= window_end.date(),
                      ))
                      .all())

        sent = 0
        for rdv in candidates:
            try:
                # Combine date + heure pour comparer precisement
                rdv_dt = datetime.combine(rdv.date_rendez_vous, rdv.heure)
                if not (window_start <= rdv_dt <= window_end):
                    continue

                patient = Patient.query.get(rdv.id_patient)
                if not patient:
                    continue
                user = User.query.get(patient.id_user)
                if not user or not user.email:
                    continue

                date_str = rdv.date_rendez_vous.strftime('%d/%m/%Y')
                heure_str = rdv.heure.strftime('%H:%M')

                email_service.send_rdv_rappel(
                    to_email=user.email,
                    prenom=user.prenom or '',
                    date_str=date_str,
                    heure_str=heure_str,
                )

                # Notification dans l'app aussi
                try:
                    notification_service.create(
                        user.id,
                        'Rappel : rendez-vous demain',
                        f'Votre rendez-vous est prevu le {date_str} a {heure_str}.',
                        'info',
                        '/appointment',
                    )
                except Exception:
                    pass  # la notif est un nice-to-have, on ne bloque pas le rappel

                rdv.rappel_envoye = True
                sent += 1
            except Exception as exc:  # noqa: BLE001
                app.logger.warning(f'[reminder] RDV {rdv.id_rendez_vous} : {exc}')

        if sent:
            db.session.commit()
            app.logger.info(f'[reminder] {sent} rappel(s) envoye(s).')


def start_scheduler(app):
    """Initialise le scheduler. A appeler une seule fois au demarrage de Flask."""
    # En mode debug, Flask spawn un process reloader. On evite de demarrer 2 schedulers.
    if app.debug and os.environ.get('WERKZEUG_RUN_MAIN') != 'true':
        return

    scheduler = BackgroundScheduler(daemon=True, timezone='Africa/Tunis')
    scheduler.add_job(
        func=lambda: _send_pending_reminders(app),
        trigger='interval',
        minutes=INTERVAL_MINUTES,
        next_run_time=datetime.now() + timedelta(seconds=10),  # premier check ~10s apres demarrage
        id='rdv_reminders',
        replace_existing=True,
    )
    scheduler.start()
    app.logger.info(
        f'[reminder] Scheduler demarre — verification toutes les {INTERVAL_MINUTES} min.'
    )
