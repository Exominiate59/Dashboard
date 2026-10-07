class GithubNotConfiguredError(Exception):
    pass


class GithubAuthError(Exception):
    """GitHub refused the code or the access token."""


class GithubRateLimitError(Exception):
    pass


class GithubNotFoundError(Exception):
    pass


class GithubProviderError(Exception):
    pass


class GithubNotConnectedError(Exception):
    pass
