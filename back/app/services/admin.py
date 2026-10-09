import logging

from pymongo.errors import DuplicateKeyError
from starlette.concurrency import run_in_threadpool

from app.core.config import settings
from app.core.security import ADMIN_ROLE, password_hasher
from app.db.mongo import get_database

logger = logging.getLogger(__name__)


async def ensure_admin_account() -> None:
    if not settings.admin_email or not settings.admin_password:
        logger.info("ADMIN_EMAIL ou ADMIN_PASSWORD absent : aucun compte administrateur.")
        return

    email = settings.admin_email.strip().lower()
    password_hash = await run_in_threadpool(
        password_hasher.hash, settings.admin_password
    )

    try:
        result = await get_database().users.update_one(
            {"email": email},
            {
                "$set": {"role": ADMIN_ROLE, "password_hash": password_hash},
                "$setOnInsert": {
                    "username": settings.admin_username,
                    "email": email,
                },
            },
            upsert=True,
        )
    except DuplicateKeyError:
        logger.warning(
            "Le nom d'utilisateur %s est déjà pris par un autre compte : "
            "administrateur non créé.",
            settings.admin_username,
        )
        return

    logger.info(
        "Compte administrateur %s.", "créé" if result.upserted_id else "mis à jour"
    )
