from celery import Celery
from app.core.config import settings

celery_app = Celery(
    "magic_recruit",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
    include=["app.core.tasks"],
)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    beat_schedule={
        # Hourly email ingest for all connected users
        "ingest-emails-hourly": {
            "task": "app.core.tasks.trigger_all_email_ingests",
            "schedule": 3600.0,
        },
    },
)
