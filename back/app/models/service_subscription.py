from typing import Literal

from pydantic import BaseModel, Field


class ServiceSubscription(BaseModel):
    name: str
    # free: nothing to provide, available to everyone
    # oauth: the third-party account is linked through OAuth 2.0
    # manual: the user provides an identifier of the external account
    access: Literal["free", "oauth", "manual"]
    subscribed: bool
    # Label of the linked account (GitHub login, Riot ID and region)
    account: str | None = None
    subscribed_at: str | None = None
    # Where to send the person to subscribe: none, the OAuth login route or a form
    subscribe_method: Literal["none", "oauth", "form"]
    subscribe_url: str | None = None


class SubscribeRequest(BaseModel):
    riot_id: str | None = Field(
        default=None, min_length=3, max_length=50, pattern=r"^.+#.+$"
    )
    region: str | None = Field(default=None, min_length=2, max_length=10)


class UnsubscribeResult(BaseModel):
    removed_widgets: int
