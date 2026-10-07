from pydantic import BaseModel


class GithubOAuthLogin(BaseModel):
    authorize_url: str


class GithubProfile(BaseModel):
    id: int
    login: str
    name: str | None = None
    avatar_url: str | None = None


class GithubConnection(BaseModel):
    connected: bool
    login: str | None = None
    name: str | None = None
    picture: str | None = None
    connected_at: str | None = None


class GithubRepo(BaseModel):
    name: str
    full_name: str
    description: str | None
    language: str | None
    stars: int
    forks: int
    open_issues: int
    pushed_at: str | None
    url: str


class GithubRepoList(BaseModel):
    sort: str
    repositories: list[GithubRepo]
    fetched_at: str


class GithubCommit(BaseModel):
    sha: str
    message: str
    author: str | None
    date: str | None
    url: str


class GithubCommitList(BaseModel):
    repo: str
    commits: list[GithubCommit]
    fetched_at: str


class GithubContributionWeek(BaseModel):
    week_start: str
    count: int


class GithubContributions(BaseModel):
    weeks: list[GithubContributionWeek]
    total: int
    fetched_at: str


class GithubLanguage(BaseModel):
    name: str
    repos: int
    share: float


class GithubLanguages(BaseModel):
    languages: list[GithubLanguage]
    fetched_at: str


class GithubPullRequest(BaseModel):
    number: int
    title: str
    repo: str
    state: str
    comments: int
    created_at: str
    url: str


class GithubPullRequestList(BaseModel):
    state: str
    pull_requests: list[GithubPullRequest]
    fetched_at: str
