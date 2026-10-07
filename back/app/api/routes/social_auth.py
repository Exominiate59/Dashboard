import hmac
import secrets
from urllib.parse import urlencode

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import RedirectResponse

from app.core.config import settings
from app.core.oauth_state import InvalidOAuthStateError, create_state, read_state
from app.core.security import create_access_token
from app.db.mongo import get_database
from app.models.social_auth import SocialExchange, SocialProviders
from app.models.user import TokenResponse
from app.services.social_login import accounts, providers
from app.services.social_login.errors import (
    EmailTakenError,
    ProviderAuthError,
    ProviderUnavailableError,
    SocialLoginError,
)

router = APIRouter(prefix="/api/auth/oauth", tags=["Comptes"])

# Binds the flow to the browser that started it: without it, an attacker could
# send a victim a callback link and sign them in to the attacker's account.
NONCE_COOKIE = "social_login_nonce"
# The GitHub callback lives outside /api/auth/oauth: the cookie must reach it too.
COOKIE_PATH = "/api"


def _purpose(provider: str) -> str:
    return f"social_login_{provider}"


def _check_provider(provider: str) -> None:
    if provider not in providers.PROVIDERS:
        raise HTTPException(404, "Fournisseur inconnu.")


def _login_page(status: str) -> str:
    return f"{settings.frontend_url}/login?{urlencode({'social': status})}"


@router.get("/providers", response_model=SocialProviders)
async def available_providers() -> SocialProviders:
    """Providers configured on this server: the front only shows those buttons."""
    return SocialProviders(
        providers=[
            name for name in providers.PROVIDERS if providers.is_configured(name)
        ]
    )


@router.get("/{provider}/start", include_in_schema=False)
async def start(provider: str) -> RedirectResponse:
    """Send the browser to the provider's consent page."""
    _check_provider(provider)
    if not providers.is_configured(provider):
        return RedirectResponse(_login_page("disabled"), 302)

    nonce = secrets.token_urlsafe(16)
    response = RedirectResponse(
        providers.authorize_url(provider, create_state(nonce, _purpose(provider))), 302
    )
    response.set_cookie(
        NONCE_COOKIE,
        nonce,
        max_age=600,
        httponly=True,
        samesite="lax",
        secure=settings.frontend_url.startswith("https://"),
        path=COOKIE_PATH,
    )
    return response


async def _finish(
    provider: str,
    code: str | None,
    state: str | None,
    error: str | None,
    cookie: str | None,
) -> str:
    """Return the front URL to send the browser to."""
    if error:
        return _login_page("denied")
    if not code or not state:
        return _login_page("error")

    try:
        nonce = read_state(state, _purpose(provider))
    except InvalidOAuthStateError:
        return _login_page("error")
    if not cookie or not hmac.compare_digest(cookie, nonce):
        return _login_page("error")

    try:
        profile = await providers.fetch_profile(provider, code)
        user_id = await accounts.resolve_user(profile)
    except EmailTakenError:
        return _login_page("email_taken")
    except (ProviderAuthError, ProviderUnavailableError, SocialLoginError):
        return _login_page("error")

    login_code = await accounts.create_login_code(user_id)
    return f"{settings.frontend_url}/auth/callback?{urlencode({'code': login_code})}"


def is_login_state(provider: str, state: str) -> bool:
    """Tell a sign-in state from the state of another flow sharing the same callback."""
    try:
        read_state(state, _purpose(provider))
    except InvalidOAuthStateError:
        return False
    return True


async def handle_callback(
    provider: str,
    request: Request,
    code: str | None,
    state: str | None,
    error: str | None,
) -> RedirectResponse:
    destination = await _finish(
        provider, code, state, error, request.cookies.get(NONCE_COOKIE)
    )
    response = RedirectResponse(destination, 302)
    response.delete_cookie(NONCE_COOKIE, path=COOKIE_PATH)
    return response


@router.get("/{provider}/callback", include_in_schema=False)
async def callback(
    provider: str,
    request: Request,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
) -> RedirectResponse:
    """Called by the browser when the provider sends the person back."""
    _check_provider(provider)
    return await handle_callback(provider, request, code, state, error)


@router.post("/exchange", response_model=TokenResponse)
async def exchange(body: SocialExchange) -> TokenResponse:
    """Trade the one-time code from the redirect for a Dashboard token."""
    user_id = await accounts.consume_login_code(body.code)
    user = await get_database().users.find_one({"_id": user_id}) if user_id else None
    if user is None:
        raise HTTPException(401, "Code de connexion invalide ou expiré.")
    return TokenResponse(
        access_token=create_access_token(str(user["_id"])),
        username=user["username"],
    )
