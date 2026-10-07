import { authFetch } from './client';

export type GithubConnection = {
  connected: boolean;
  login: string | null;
  name: string | null;
  picture: string | null;
  connected_at: string | null;
};

export type GithubRepo = {
  name: string;
  full_name: string;
  description: string | null;
  language: string | null;
  stars: number;
  forks: number;
  open_issues: number;
  pushed_at: string | null;
  url: string;
};

export type GithubRepoList = {
  sort: string;
  repositories: GithubRepo[];
  fetched_at: string;
};

export type GithubCommit = {
  sha: string;
  message: string;
  author: string | null;
  date: string | null;
  url: string;
};

export type GithubCommitList = {
  repo: string;
  commits: GithubCommit[];
  fetched_at: string;
};

export type GithubContributions = {
  weeks: { week_start: string; count: number }[];
  total: number;
  fetched_at: string;
};

export type GithubLanguages = {
  languages: { name: string; repos: number; share: number }[];
  fetched_at: string;
};

export type GithubPullRequest = {
  number: number;
  title: string;
  repo: string;
  state: string;
  comments: number;
  created_at: string;
  url: string;
};

export type GithubPullRequestList = {
  state: string;
  pull_requests: GithubPullRequest[];
  fetched_at: string;
};

export type RepoSort = 'pushed' | 'stars';
export type PullState = 'open' | 'closed' | 'merged';

export class GithubNotConnectedError extends Error {}

async function read<T>(response: Response): Promise<T> {
  if (response.status === 403) {
    throw new GithubNotConnectedError('Compte GitHub non connecté.');
  }
  if (response.status === 404) throw new Error('Dépôt introuvable ou privé.');
  if (response.status === 429) {
    throw new Error('Limite de requêtes GitHub atteinte, réessayez dans quelques minutes.');
  }
  if (response.status === 503) {
    throw new Error("La connexion GitHub n'est pas configurée sur ce serveur.");
  }
  if (!response.ok) throw new Error('Le service GitHub est indisponible pour le moment.');
  return response.json() as Promise<T>;
}

export async function getConnection(): Promise<GithubConnection> {
  return read(await authFetch('/api/github/connection'));
}

export async function startGithubOAuth(): Promise<string> {
  const data = await read<{ authorize_url: string }>(
    await authFetch('/api/github/oauth/login'),
  );
  return data.authorize_url;
}

export async function disconnectGithub(): Promise<void> {
  const response = await authFetch('/api/github/connection', { method: 'DELETE' });
  if (!response.ok) throw new Error('Déconnexion impossible.');
}

export async function getRepositories(
  limit: number,
  sort: RepoSort,
): Promise<GithubRepoList> {
  const query = new URLSearchParams({ limit: String(limit), sort });
  return read(await authFetch(`/api/github/repositories?${query}`));
}

export async function getCommits(repo: string, limit: number): Promise<GithubCommitList> {
  const query = new URLSearchParams({ repo, limit: String(limit) });
  return read(await authFetch(`/api/github/commits?${query}`));
}

export async function getContributions(weeks: number): Promise<GithubContributions> {
  const query = new URLSearchParams({ weeks: String(weeks) });
  return read(await authFetch(`/api/github/contributions?${query}`));
}

export async function getLanguages(limit: number): Promise<GithubLanguages> {
  const query = new URLSearchParams({ limit: String(limit) });
  return read(await authFetch(`/api/github/languages?${query}`));
}

export async function getPullRequests(
  state: PullState,
  limit: number,
): Promise<GithubPullRequestList> {
  const query = new URLSearchParams({ state, limit: String(limit) });
  return read(await authFetch(`/api/github/pull-requests?${query}`));
}

export function formatDate(value: string | null) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
  });
}
