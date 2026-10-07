class SocialLoginError(Exception):
    pass


class ProviderAuthError(SocialLoginError):
    """The provider refused the authorization code."""


class ProviderUnavailableError(SocialLoginError):
    pass


class EmailTakenError(SocialLoginError):
    """The provider email already belongs to another Dashboard account."""
