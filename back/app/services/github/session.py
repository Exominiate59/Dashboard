from bson import ObjectId

from app.models.github import GithubProfile
from app.services import accounts
from app.services.github import oauth
from app.services.github.errors import GithubNotConnectedError

SERVICE = "github"


async def link(user_id: ObjectId, token: str, profile: GithubProfile) -> None:
    # GitHub OAuth app tokens do not expire: there is no refresh token to keep.
    await accounts.save_account(
        user_id,
        SERVICE,
        provider_user_id=profile.id,
        name=profile.name or profile.login,
        picture=profile.avatar_url,
        tokens={"access_token": token},
        expires_at=None,
        scope=oauth.SCOPE,
        extra={"login": profile.login},
    )


async def get_connection(user_id: ObjectId) -> tuple[dict, str]:
    """Return (stored account, access token) of the user's linked account."""
    loaded = await accounts.load_account(user_id, SERVICE)
    if loaded is None:
        raise GithubNotConnectedError
    document, tokens = loaded
    return document, tokens["access_token"]


async def unlink(user_id: ObjectId) -> None:
    loaded = await accounts.load_account(user_id, SERVICE)
    if loaded is not None:
        await oauth.revoke(loaded[1]["access_token"])
    await accounts.delete_account(user_id, SERVICE)
