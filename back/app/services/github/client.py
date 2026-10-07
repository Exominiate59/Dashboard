from datetime import UTC, datetime

import httpx

from app.models.github import (
    GithubCommit,
    GithubCommitList,
    GithubContributions,
    GithubContributionWeek,
    GithubLanguage,
    GithubLanguages,
    GithubProfile,
    GithubPullRequest,
    GithubPullRequestList,
    GithubRepo,
    GithubRepoList,
)
from app.services.github.errors import (
    GithubAuthError,
    GithubNotFoundError,
    GithubProviderError,
    GithubRateLimitError,
)

API_URL = "https://api.github.com"

CONTRIBUTIONS_QUERY = """
query {
  viewer {
    contributionsCollection {
      contributionCalendar {
        weeks { firstDay contributionDays { contributionCount } }
      }
    }
  }
}
"""


def _fetched_at() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")


async def _request(
    token: str, method: str, path: str, *, params: dict | None = None, json=None
):
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.request(
                method,
                f"{API_URL}{path}",
                params=params,
                json=json,
                headers={
                    "Authorization": f"Bearer {token}",
                    "Accept": "application/vnd.github+json",
                    "X-GitHub-Api-Version": "2022-11-28",
                },
            )
        if response.status_code == 401:
            raise GithubAuthError
        if response.status_code == 404:
            raise GithubNotFoundError
        if response.status_code == 409:  # empty repository
            return []
        if response.status_code == 429 or (
            response.status_code == 403
            and (
                response.headers.get("x-ratelimit-remaining") == "0"
                or "rate limit" in response.text.lower()
            )
        ):
            raise GithubRateLimitError
        response.raise_for_status()
        return response.json()
    except (GithubAuthError, GithubNotFoundError, GithubRateLimitError):
        raise
    except (httpx.HTTPError, ValueError) as error:
        raise GithubProviderError from error


async def get_profile(token: str) -> GithubProfile:
    data = await _request(token, "GET", "/user")
    try:
        return GithubProfile(
            id=data["id"],
            login=data["login"],
            name=data.get("name"),
            avatar_url=data.get("avatar_url"),
        )
    except (KeyError, TypeError) as error:
        raise GithubProviderError from error


def _repo(item: dict) -> GithubRepo:
    return GithubRepo(
        name=item["name"],
        full_name=item["full_name"],
        description=item.get("description"),
        language=item.get("language"),
        stars=item.get("stargazers_count", 0),
        forks=item.get("forks_count", 0),
        open_issues=item.get("open_issues_count", 0),
        pushed_at=item.get("pushed_at"),
        url=item["html_url"],
    )


async def _own_repositories(token: str) -> list[dict]:
    return await _request(
        token,
        "GET",
        "/user/repos",
        params={
            "visibility": "public",
            "affiliation": "owner",
            "sort": "pushed",
            "per_page": 100,
        },
    )


async def get_repositories(token: str, limit: int, sort: str) -> GithubRepoList:
    try:
        items = await _own_repositories(token)
        if sort == "stars":
            items = sorted(
                items, key=lambda i: i.get("stargazers_count", 0), reverse=True
            )
        return GithubRepoList(
            sort=sort,
            repositories=[_repo(item) for item in items[:limit]],
            fetched_at=_fetched_at(),
        )
    except (KeyError, TypeError, AttributeError) as error:
        raise GithubProviderError from error


async def get_commits(token: str, repo: str, limit: int) -> GithubCommitList:
    items = await _request(
        token, "GET", f"/repos/{repo}/commits", params={"per_page": limit}
    )
    try:
        return GithubCommitList(
            repo=repo,
            commits=[
                GithubCommit(
                    sha=item["sha"][:7],
                    message=item["commit"]["message"].split("\n", 1)[0],
                    author=(item.get("author") or {}).get("login")
                    or item["commit"]["author"].get("name"),
                    date=item["commit"]["author"].get("date"),
                    url=item["html_url"],
                )
                for item in items
            ],
            fetched_at=_fetched_at(),
        )
    except (KeyError, TypeError, AttributeError) as error:
        raise GithubProviderError from error


async def get_contributions(token: str, weeks: int) -> GithubContributions:
    data = await _request(
        token, "POST", "/graphql", json={"query": CONTRIBUTIONS_QUERY}
    )
    try:
        if data.get("errors"):
            raise GithubProviderError
        calendar = data["data"]["viewer"]["contributionsCollection"][
            "contributionCalendar"
        ]["weeks"]
        selected = [
            GithubContributionWeek(
                week_start=week["firstDay"],
                count=sum(day["contributionCount"] for day in week["contributionDays"]),
            )
            for week in calendar[-weeks:]
        ]
        return GithubContributions(
            weeks=selected,
            total=sum(week.count for week in selected),
            fetched_at=_fetched_at(),
        )
    except (KeyError, TypeError, AttributeError) as error:
        raise GithubProviderError from error


async def get_languages(token: str, limit: int) -> GithubLanguages:
    items = await _own_repositories(token)
    try:
        counts: dict[str, int] = {}
        for item in items:
            if item.get("fork") or not item.get("language"):
                continue
            counts[item["language"]] = counts.get(item["language"], 0) + 1
    except (TypeError, AttributeError) as error:
        raise GithubProviderError from error

    total = sum(counts.values())
    ranked = sorted(counts.items(), key=lambda entry: (-entry[1], entry[0]))[:limit]
    return GithubLanguages(
        languages=[
            GithubLanguage(name=name, repos=count, share=round(count / total, 4))
            for name, count in ranked
        ],
        fetched_at=_fetched_at(),
    )


async def get_pull_requests(
    token: str, state: str, limit: int
) -> GithubPullRequestList:
    profile = await get_profile(token)
    qualifier = {
        "open": "is:open",
        "closed": "is:closed is:unmerged",
        "merged": "is:merged",
    }
    data = await _request(
        token,
        "GET",
        "/search/issues",
        params={
            "q": f"is:pr author:{profile.login} {qualifier[state]}",
            "sort": "created",
            "order": "desc",
            "per_page": limit,
        },
    )
    try:
        return GithubPullRequestList(
            state=state,
            pull_requests=[
                GithubPullRequest(
                    number=item["number"],
                    title=item["title"],
                    repo=item["repository_url"].removeprefix(f"{API_URL}/repos/"),
                    state=state,
                    comments=item.get("comments", 0),
                    created_at=item["created_at"],
                    url=item["html_url"],
                )
                for item in data["items"]
            ],
            fetched_at=_fetched_at(),
        )
    except (KeyError, TypeError, AttributeError) as error:
        raise GithubProviderError from error
