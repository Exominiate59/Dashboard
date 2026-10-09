import { useEffect, useRef, useState } from 'react';
import {
  Braces,
  CalendarRange,
  GitCommitHorizontal,
  GitPullRequest,
  LoaderCircle,
  Star,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';

import {
  GithubNotConnectedError,
  formatDate,
  getCommits,
  getContributions,
  getLanguages,
  getPullRequests,
  getRepositories,
  startGithubOAuth,
  type GithubCommitList,
  type GithubContributions,
  type GithubLanguages,
  type GithubPullRequestList,
  type GithubRepoList,
  type PullState,
  type RepoSort,
} from '../api/github';
import { useTimer } from '../lib/timer';
import type { WidgetInstanceProps } from './types';

type Mode = 'repositories' | 'commits' | 'contributions' | 'languages' | 'pulls';

const LIMIT_OPTIONS = [3, 5, 10];
const WEEK_OPTIONS = [4, 8, 12, 26, 52];

const MODE_META: Record<Mode, { label: string; icon: typeof Star; skin: string }> = {
  repositories: {
    label: 'Dépôts',
    icon: Star,
    skin: 'from-slate-600 via-slate-800 to-black',
  },
  commits: {
    label: 'Commits',
    icon: GitCommitHorizontal,
    skin: 'from-indigo-600 via-slate-800 to-black',
  },
  contributions: {
    label: 'Contributions',
    icon: CalendarRange,
    skin: 'from-emerald-600 via-green-900 to-black',
  },
  languages: {
    label: 'Langages',
    icon: Braces,
    skin: 'from-violet-600 via-slate-800 to-black',
  },
  pulls: {
    label: 'Pull requests',
    icon: GitPullRequest,
    skin: 'from-sky-600 via-slate-800 to-black',
  },
};

export default function GithubWidget({
  mode = 'repositories',
  instanceId,
  initialConfig,
  refreshRate,
  onSave,
}: { mode?: Mode } & WidgetInstanceProps) {
  const meta = MODE_META[mode];

  const [limit, setLimit] = useState(Number(initialConfig.limit) || 5);
  const [sort, setSort] = useState<RepoSort>((initialConfig.sort as RepoSort) ?? 'pushed');
  const [repo, setRepo] = useState(initialConfig.repo ?? '');
  const [weeks, setWeeks] = useState(Number(initialConfig.weeks) || 12);
  const [state, setState] = useState<PullState>(
    (initialConfig.state as PullState) ?? 'open',
  );

  const [repos, setRepos] = useState<GithubRepoList | null>(null);
  const [commits, setCommits] = useState<GithubCommitList | null>(null);
  const [contributions, setContributions] = useState<GithubContributions | null>(null);
  const [languages, setLanguages] = useState<GithubLanguages | null>(null);
  const [pulls, setPulls] = useState<GithubPullRequestList | null>(null);

  const [notConnected, setNotConnected] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [editing, setEditing] = useState(mode === 'commits' && !initialConfig.repo);

  const firstRender = useRef(true);
  const widgetRef = useRef<HTMLButtonElement>(null);

  async function load(values: {
    limit: number;
    sort: RepoSort;
    repo: string;
    weeks: number;
    state: PullState;
  }) {
    setError('');
    setIsLoading(true);
    try {
      if (mode === 'repositories') {
        setRepos(await getRepositories(values.limit, values.sort));
      } else if (mode === 'commits') {
        if (!values.repo) return;
        setCommits(await getCommits(values.repo, values.limit));
      } else if (mode === 'contributions') {
        setContributions(await getContributions(values.weeks));
      } else if (mode === 'languages') {
        setLanguages(await getLanguages(values.limit));
      } else {
        setPulls(await getPullRequests(values.state, values.limit));
      }
      setNotConnected(false);
      setEditing(false);
    } catch (requestError) {
      if (requestError instanceof GithubNotConnectedError) {
        setNotConnected(true);
      } else {
        setError(
          requestError instanceof Error ? requestError.message : 'Chargement impossible.',
        );
      }
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void load({ limit, sort, repo, weeks, state });
  }, []);

  useTimer(instanceId, refreshRate, () => {
    if (!editing && !notConnected) void load({ limit, sort, repo, weeks, state });
  });

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (!editing) widgetRef.current?.focus({ preventScroll: true });
  }, [editing]);

  async function connect() {
    setError('');
    setIsLoading(true);
    try {
      window.location.assign(await startGithubOAuth());
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Connexion impossible.',
      );
      setIsLoading(false);
    }
  }

  function applyAndSave() {
    void load({ limit, sort, repo, weeks, state }).then(() => {
      if (mode === 'repositories') onSave({ limit: String(limit), sort });
      else if (mode === 'commits') onSave({ repo: repo.trim(), limit: String(limit) });
      else if (mode === 'contributions') onSave({ weeks: String(weeks) });
      else if (mode === 'languages') onSave({ limit: String(limit) });
      else onSave({ state, limit: String(limit) });
    });
  }

  const Icon = meta.icon;

  if (notConnected) {
    return (
      <Card className="w-full rounded-3xl py-6 [--card-spacing:--spacing(6)]">
        <CardHeader>
          <div className="mb-3 flex items-center justify-between gap-3">
            <span className="rounded-xl bg-accent p-3 text-accent-foreground">
              <Icon aria-hidden="true" />
            </span>
            <Badge variant="secondary">GitHub</Badge>
          </div>
          <CardTitle>
            <h2 className="text-xl font-semibold">Connecter GitHub</h2>
          </CardTitle>
          <CardDescription>
            Autorisez l'accès à vos données publiques pour afficher ce widget.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <p
              role="alert"
              className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
            >
              {error}
            </p>
          )}
          <Button
            type="button"
            disabled={isLoading}
            onClick={() => void connect()}
            className="h-auto min-h-11 w-full px-3 whitespace-normal"
          >
            {isLoading ? (
              <LoaderCircle
                className="size-4 animate-spin"
                aria-hidden="true"
              />
            ) : (
              'Connecter GitHub'
            )}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const hasData =
    (mode === 'repositories' && repos) ||
    (mode === 'commits' && commits) ||
    (mode === 'contributions' && contributions) ||
    (mode === 'languages' && languages) ||
    (mode === 'pulls' && pulls);

  if (!editing && hasData) {
    return (
      <Card className="w-full gap-0 rounded-[2rem] p-0 shadow-lg ring-0">
        <button
          ref={widgetRef}
          type="button"
          onClick={() => setEditing(true)}
          aria-label={`Modifier le widget ${meta.label}`}
          className={`flex w-full flex-col rounded-[2rem] bg-gradient-to-br ${meta.skin} p-6 text-left text-white shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`}
        >
          <Badge
            variant="secondary"
            className="mb-3 w-fit border-white/20 bg-white/15 text-white"
          >
            <Icon aria-hidden="true" />
            {meta.label}
          </Badge>

          {mode === 'repositories' && repos && (
            <>
              <span className="text-xl font-semibold">
                {sort === 'stars' ? 'Dépôts les plus étoilés' : 'Dépôts récents'}
              </span>
              <span className="mt-4 w-full divide-y divide-white/10">
                {repos.repositories.map((entry) => (
                  <span
                    key={entry.full_name}
                    className="flex items-center justify-between gap-3 py-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">
                        {entry.name}
                      </span>
                      <span className="block truncate text-xs text-white/90">
                        {entry.language ?? 'Sans langage'} · {formatDate(entry.pushed_at)}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-xs tabular-nums text-white/90">
                      <Star
                        aria-hidden="true"
                        className="size-3"
                      />
                      {entry.stars}
                    </span>
                  </span>
                ))}
              </span>
            </>
          )}

          {mode === 'commits' && commits && (
            <>
              <span className="truncate text-xl font-semibold">{commits.repo}</span>
              <span className="mt-4 w-full divide-y divide-white/10">
                {commits.commits.map((entry) => (
                  <span
                    key={entry.sha}
                    className="flex items-start justify-between gap-3 py-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">
                        {entry.message.split('\n')[0]}
                      </span>
                      <span className="block truncate text-xs text-white/90">
                        {entry.author ?? 'Inconnu'} · {formatDate(entry.date)}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-xs text-white/90">
                      {entry.sha.slice(0, 7)}
                    </span>
                  </span>
                ))}
              </span>
            </>
          )}

          {mode === 'contributions' && contributions && (
            <>
              <span className="text-xl font-semibold">
                {contributions.total} contribution{contributions.total > 1 ? 's' : ''}
              </span>
              <span className="mt-1 text-xs text-white/90">
                sur {contributions.weeks.length} semaines
              </span>
              <span className="mt-5 flex h-24 w-full items-end gap-1">
                {contributions.weeks.map((week) => {
                  const peak = Math.max(
                    ...contributions.weeks.map((entry) => entry.count),
                    1,
                  );
                  return (
                    <span
                      key={week.week_start}
                      title={`${week.week_start} : ${week.count}`}
                      className="min-w-1 flex-1 rounded-sm bg-white/80"
                      style={{ height: `${Math.max((week.count / peak) * 100, 4)}%` }}
                    />
                  );
                })}
              </span>
            </>
          )}

          {mode === 'languages' && languages && (
            <>
              <span className="text-xl font-semibold">Langages utilisés</span>
              <span className="mt-4 w-full">
                {languages.languages.map((entry) => (
                  <span
                    key={entry.name}
                    className="mb-3 block"
                  >
                    <span className="flex items-center justify-between text-sm">
                      <span className="truncate font-medium">{entry.name}</span>
                      <span className="shrink-0 tabular-nums text-white/90">
                        {Math.round(entry.share * 100)} %
                      </span>
                    </span>
                    <span className="mt-1 block h-1.5 w-full rounded-full bg-white/20">
                      <span
                        className="block h-full rounded-full bg-white"
                        style={{ width: `${Math.max(entry.share * 100, 2)}%` }}
                      />
                    </span>
                  </span>
                ))}
              </span>
            </>
          )}

          {mode === 'pulls' && pulls && (
            <>
              <span className="text-xl font-semibold">
                Pull requests {pulls.state === 'open' ? 'ouvertes' : pulls.state === 'merged' ? 'fusionnées' : 'fermées'}
              </span>
              <span className="mt-4 w-full divide-y divide-white/10">
                {pulls.pull_requests.map((entry) => (
                  <span
                    key={`${entry.repo}-${entry.number}`}
                    className="flex items-start justify-between gap-3 py-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">
                        {entry.title}
                      </span>
                      <span className="block truncate text-xs text-white/90">
                        {entry.repo} · #{entry.number}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-white/90">
                      {formatDate(entry.created_at)}
                    </span>
                  </span>
                ))}
              </span>
            </>
          )}

          <span className="mt-4 text-xs text-white/90">Touchez pour modifier</span>
        </button>
      </Card>
    );
  }

  return (
    <Card className="w-full rounded-3xl py-6 [--card-spacing:--spacing(6)]">
      <CardHeader>
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className="rounded-xl bg-accent p-3 text-accent-foreground">
            <Icon aria-hidden="true" />
          </span>
          <Badge variant="secondary">GitHub</Badge>
        </div>
        <CardTitle>
          <h2 className="text-xl font-semibold">Configurer {meta.label.toLowerCase()}</h2>
        </CardTitle>
        <CardDescription>
          {mode === 'commits'
            ? 'Indiquez un dépôt public au format propriétaire/nom.'
            : 'Choisissez ce que le widget doit afficher.'}
        </CardDescription>
      </CardHeader>

      <CardContent>
        {mode === 'commits' && (
          <label className="mb-4 grid gap-2 text-sm font-medium">
            Dépôt
            <Input
              className="h-11"
              placeholder="facebook/react"
              value={repo}
              disabled={isLoading}
              onChange={(event) => setRepo(event.target.value)}
            />
          </label>
        )}

        {mode === 'repositories' && (
          <label className="mb-4 grid gap-2 text-sm font-medium">
            Trier par
            <NativeSelect
              className="w-full [&_select]:h-11"
              value={sort}
              disabled={isLoading}
              onChange={(event) => setSort(event.target.value as RepoSort)}
            >
              <option value="pushed">Activité récente</option>
              <option value="stars">Étoiles</option>
            </NativeSelect>
          </label>
        )}

        {mode === 'pulls' && (
          <label className="mb-4 grid gap-2 text-sm font-medium">
            État
            <NativeSelect
              className="w-full [&_select]:h-11"
              value={state}
              disabled={isLoading}
              onChange={(event) => setState(event.target.value as PullState)}
            >
              <option value="open">Ouvertes</option>
              <option value="merged">Fusionnées</option>
              <option value="closed">Fermées</option>
            </NativeSelect>
          </label>
        )}

        {mode === 'contributions' ? (
          <label className="mb-4 grid gap-2 text-sm font-medium">
            Nombre de semaines
            <NativeSelect
              className="w-full [&_select]:h-11"
              value={weeks}
              disabled={isLoading}
              onChange={(event) => setWeeks(Number(event.target.value))}
            >
              {WEEK_OPTIONS.map((value) => (
                <option
                  key={value}
                  value={value}
                >
                  {value}
                </option>
              ))}
            </NativeSelect>
          </label>
        ) : (
          <label className="mb-4 grid gap-2 text-sm font-medium">
            Nombre d'entrées
            <NativeSelect
              className="w-full [&_select]:h-11"
              value={limit}
              disabled={isLoading}
              onChange={(event) => setLimit(Number(event.target.value))}
            >
              {LIMIT_OPTIONS.map((value) => (
                <option
                  key={value}
                  value={value}
                >
                  {value}
                </option>
              ))}
            </NativeSelect>
          </label>
        )}

        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <div className="flex gap-2">
          <Button
            type="button"
            disabled={isLoading}
            onClick={applyAndSave}
            className="h-11 flex-1"
          >
            {isLoading ? (
              <LoaderCircle
                className="size-4 animate-spin"
                aria-hidden="true"
              />
            ) : (
              'Appliquer'
            )}
          </Button>
          {hasData && (
            <Button
              type="button"
              variant="ghost"
              disabled={isLoading}
              onClick={() => setEditing(false)}
              className="h-11"
            >
              Annuler
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
