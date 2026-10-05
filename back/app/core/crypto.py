import base64
import hashlib

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings


def _fernet() -> Fernet:
    # Key derived from JWT_SECRET: no extra secret to manage. Changing JWT_SECRET
    # makes stored tokens unreadable, so users simply reconnect their account.
    digest = hashlib.sha256(b"third-party-tokens:" + settings.jwt_secret.encode())
    return Fernet(base64.urlsafe_b64encode(digest.digest()))


def encrypt_secret(value: str) -> str:
    return _fernet().encrypt(value.encode()).decode()


def decrypt_secret(token: str) -> str | None:
    try:
        return _fernet().decrypt(token.encode()).decode()
    except InvalidToken:
        return None
