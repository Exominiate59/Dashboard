import {
  ChevronDown,
  Gamepad2,
  LoaderCircle,
  Settings2,
  Star,
  Swords,
  Trophy,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { useEffect, useId, useRef, useState } from 'react';

import {
  RIOT_REGIONS,
  fetchChampionMastery,
  fetchMatchHistory,
  fetchRank,
  formatDuration,
  positionLabel,
  type ChampionMastery,
  type MatchSummary,
  type RankEntry,
} from '../api/riot';
import { useTimer } from '../lib/timer';
import type { WidgetInstanceProps } from './types';

const QUEUE_LABELS: Record<string, string> = {
  RANKED_SOLO_5x5: 'Solo/Duo',
  RANKED_FLEX_SR: 'Flex',
};

function queueLabel(queueType: string) {
  return QUEUE_LABELS[queueType] ?? queueType;
}

type Mode = 'rank' | 'matches' | 'mastery';

const MODE_META: Record<Mode, { icon: typeof Trophy; title: string; label: string }> = {
  rank: { icon: Trophy, title: 'Configurer le classement', label: 'Classement' },
  matches: { icon: Swords, title: "Configurer l'historique", label: 'Derniers matchs' },
  mastery: { icon: Star, title: 'Configurer la maîtrise', label: 'Maîtrise' },
};

export default function RiotWidget({
  mode,
  instanceId,
  initialConfig,
  refreshRate,
  onSave,
}: { mode: Mode } & WidgetInstanceProps) {
  const titleId = useId();
  const helpId = useId();
  const meta = MODE_META[mode];

  const [riotId, setRiotId] = useState(initialConfig.riot_id ?? '');
  const [region, setRegion] = useState<string>(initialConfig.region || RIOT_REGIONS[0].value);
  const [count, setCount] = useState(Number(initialConfig.count) || 5);
  const [editing, setEditing] = useState(!initialConfig.riot_id);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [rank, setRank] = useState<RankEntry[] | null>(null);
  const [matches, setMatches] = useState<MatchSummary[] | null>(null);
  const [mastery, setMastery] = useState<ChampionMastery[] | null>(null);
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const widgetRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
    else widgetRef.current?.focus();
  }, [editing]);

  const hasData = rank !== null || matches !== null || mastery !== null;

  async function loadData(
    targetId: string,
    targetRegion: string,
    targetCount: number,
  ): Promise<boolean> {
    if (isLoading) return false;
    const trimmedId = targetId.trim();
    if (!trimmedId.includes('#')) {
      setError('Format attendu : Pseudo#TAG (ex : Faker#KR1).');
      return false;
    }
    setError('');
    setIsLoading(true);
    try {
      if (mode === 'rank') setRank(await fetchRank(trimmedId, targetRegion));
      if (mode === 'matches')
        setMatches(await fetchMatchHistory(trimmedId, targetRegion, targetCount));
      if (mode === 'mastery')
        setMastery(await fetchChampionMastery(trimmedId, targetRegion, targetCount));
      setEditing(false);
      return true;
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Une erreur est survenue.',
      );
      return false;
    } finally {
      setIsLoading(false);
    }
  }

  async function applyAndSave() {
    const success = await loadData(riotId, region, count);
    if (!success) return;
    onSave(
      mode === 'rank'
        ? { riot_id: riotId.trim(), region }
        : { riot_id: riotId.trim(), region, count: String(count) },
    );
  }

  useEffect(() => {
    if (initialConfig.riot_id) void loadData(initialConfig.riot_id, region, count);
    // Only ever restore once, from the instance's saved config.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useTimer(instanceId, refreshRate, () => {
    if (!isLoading && riotId) void loadData(riotId, region, count);
  });

  function openSettings() {
    setError('');
    setEditing(true);
    setExpandedMatchId(null);
  }

  if (!editing && mode === 'rank' && rank) {
    return (
      <Card className="w-full max-w-sm gap-0 rounded-[2rem] p-0 shadow-lg ring-0 overflow-visible">
        <button
          ref={widgetRef}
          type="button"
          onClick={openSettings}
          aria-label={`Modifier le classement de ${riotId}`}
          className="relative flex min-h-72 w-full max-w-sm flex-col overflow-hidden rounded-[2rem] bg-gradient-to-br from-amber-500 via-orange-600 to-rose-800 p-7 text-left text-white shadow-xl shadow-orange-900/15 transition hover:-translate-y-1 hover:shadow-2xl focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-orange-500 motion-reduce:transform-none"
        >
          <Badge className="mb-4 w-fit border-white/20 bg-white/15 text-white">
            <Trophy aria-hidden="true" />
            Classement
          </Badge>
          <span className="block text-2xl font-semibold">{riotId}</span>
          <span className="mt-1 block text-xs text-orange-100">
            {RIOT_REGIONS.find((r) => r.value === region)?.label}
          </span>
          <span className="mt-5 flex flex-col gap-3">
            {rank.length === 0 && <span className="text-sm text-orange-100">Non classé.</span>}
            {rank.map((entry) => (
              <span
                key={entry.queue_type}
                className="flex items-center justify-between gap-3 border-t border-white/15 pt-3 first:border-t-0 first:pt-0"
              >
                <span>
                  <span className="block text-sm font-medium">
                    {queueLabel(entry.queue_type)}
                  </span>
                  <span className="block text-xs text-orange-100">
                    {entry.tier} {entry.rank} · {entry.league_points} LP
                  </span>
                </span>
                <span className="shrink-0 text-xs text-orange-100">
                  {entry.wins}V / {entry.losses}D
                </span>
              </span>
            ))}
          </span>
          <span className="mt-4 text-xs text-orange-100">Touchez pour modifier</span>
        </button>
      </Card>
    );
  }

  if (!editing && mode === 'matches' && matches) {
    return (
      <Card className="w-full max-w-sm gap-0 rounded-[2rem] p-0 shadow-lg ring-0 overflow-visible">
        <div className="flex w-full max-w-sm flex-col rounded-[2rem] bg-gradient-to-br from-indigo-600 to-slate-900 p-6 text-white shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Badge
                variant="secondary"
                className="mb-3 w-fit border-white/20 bg-white/15 text-white"
              >
                <Swords aria-hidden="true" />
                Derniers matchs · {matches.length}
              </Badge>
              <span className="block text-2xl font-semibold">{riotId}</span>
              <span className="mt-1 block text-xs text-indigo-200">
                {RIOT_REGIONS.find((r) => r.value === region)?.label}
              </span>
            </div>
            <button
              ref={widgetRef}
              type="button"
              onClick={openSettings}
              aria-label={`Modifier l'historique de matchs de ${riotId}`}
              className="shrink-0 rounded-full bg-white/15 p-2 text-white transition hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Settings2
                aria-hidden="true"
                className="size-4"
              />
            </button>
          </div>
          {matches.length === 0 && (
            <span className="mt-4 text-sm text-indigo-200">Aucun match récent.</span>
          )}
          <ul className="mt-4 w-full divide-y divide-white/15">
            {matches.map((match) => {
              const isExpanded = expandedMatchId === match.match_id;
              return (
                <li key={match.match_id}>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedMatchId(isExpanded ? null : match.match_id)
                    }
                    aria-expanded={isExpanded}
                    className="flex w-full items-center justify-between gap-3 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    <span>
                      <span className="block text-sm font-medium">{match.champion}</span>
                      <span className="block text-xs text-indigo-200">
                        {match.kills}/{match.deaths}/{match.assists}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <Badge
                        variant={match.win ? 'default' : 'destructive'}
                        className={match.win ? 'bg-emerald-500 text-white' : ''}
                      >
                        {match.win ? 'Victoire' : 'Défaite'}
                      </Badge>
                      <ChevronDown
                        aria-hidden="true"
                        className={`size-4 text-indigo-200 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                      />
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="mb-3 rounded-xl bg-black/20 p-3 text-xs text-indigo-100">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>{match.queue_name}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDuration(match.game_duration)}</span>
                        {match.team_position && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{positionLabel(match.team_position)}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>Niveau {match.champion_level}</span>
                      </div>

                      <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                        <div>
                          <span className="block text-sm font-semibold text-white">
                            {match.cs}
                          </span>
                          <span className="text-[0.65rem] text-indigo-200">CS</span>
                        </div>
                        <div>
                          <span className="block text-sm font-semibold text-white">
                            {(match.gold_earned / 1000).toFixed(1)}k
                          </span>
                          <span className="text-[0.65rem] text-indigo-200">Or</span>
                        </div>
                        <div>
                          <span className="block text-sm font-semibold text-white">
                            {(match.damage_to_champions / 1000).toFixed(1)}k
                          </span>
                          <span className="text-[0.65rem] text-indigo-200">Dégâts</span>
                        </div>
                        <div>
                          <span className="block text-sm font-semibold text-white">
                            {match.vision_score}
                          </span>
                          <span className="text-[0.65rem] text-indigo-200">Vision</span>
                        </div>
                      </div>

                      {(match.summoner_spell_icons.length > 0 ||
                        match.item_icons.length > 0) && (
                        <div className="mt-3 flex flex-wrap items-center gap-1">
                          {match.summoner_spell_icons.map((icon) => (
                            <img
                              key={icon}
                              src={icon}
                              alt=""
                              loading="lazy"
                              className="size-6 rounded border border-white/20"
                            />
                          ))}
                          {match.summoner_spell_icons.length > 0 &&
                            match.item_icons.length > 0 && (
                              <span
                                aria-hidden="true"
                                className="mx-1 h-5 w-px bg-white/20"
                              />
                            )}
                          {match.item_icons.map((icon, index) => (
                            <img
                              key={`${icon}-${index}`}
                              src={icon}
                              alt=""
                              loading="lazy"
                              className="size-6 rounded border border-white/20"
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </Card>
    );
  }

  if (!editing && mode === 'mastery' && mastery) {
    return (
      <Card className="w-full max-w-sm gap-0 rounded-[2rem] p-0 shadow-lg ring-0 overflow-visible">
        <button
          ref={widgetRef}
          type="button"
          onClick={openSettings}
          aria-label={`Modifier la maîtrise de champions de ${riotId}`}
          className="flex w-full max-w-sm flex-col rounded-[2rem] bg-gradient-to-br from-fuchsia-600 via-purple-700 to-indigo-900 p-6 text-left text-white shadow-xl focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-fuchsia-500"
        >
          <Badge
            variant="secondary"
            className="mb-3 w-fit border-white/20 bg-white/15 text-white"
          >
            <Star aria-hidden="true" />
            Top champions
          </Badge>
          <span className="text-2xl font-semibold">{riotId}</span>
          {mastery.length === 0 && (
            <span className="mt-4 text-sm text-fuchsia-100">Aucune donnée de maîtrise.</span>
          )}
          <span className="mt-4 w-full divide-y divide-white/15">
            {mastery.map((champion) => (
              <span
                key={champion.champion_id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <span>
                  <span className="block text-sm font-medium">{champion.champion_name}</span>
                  <span className="block text-xs text-fuchsia-100">
                    Niveau {champion.champion_level}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-fuchsia-100">
                  {champion.champion_points.toLocaleString('fr-FR')} pts
                </span>
              </span>
            ))}
          </span>
          <span className="mt-4 text-xs text-fuchsia-100">Touchez pour modifier</span>
        </button>
      </Card>
    );
  }

  return (
    <Card
      role="region"
      aria-labelledby={titleId}
      className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white py-6 shadow-sm [--card-spacing:--spacing(6)]"
    >
      <CardHeader>
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
            <meta.icon aria-hidden="true" />
          </span>
          <Badge variant="secondary">{meta.label}</Badge>
        </div>
        <div className="flex items-center justify-between gap-3">
          <CardTitle>
            <h2
              id={titleId}
              className="text-xl font-semibold"
            >
              {meta.title}
            </h2>
          </CardTitle>
          {hasData && (
            <Button
              type="button"
              disabled={isLoading}
              onClick={() => setEditing(false)}
              variant="ghost"
              size="sm"
            >
              Annuler
            </Button>
          )}
        </div>
        <CardDescription>
          Renseignez un Riot ID pour personnaliser votre widget.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <label className="mb-4 grid gap-2 text-sm font-medium">
          Riot ID
          <Input
            ref={inputRef}
            className="h-11"
            placeholder="Ex : Faker#KR1"
            value={riotId}
            disabled={isLoading}
            maxLength={50}
            autoComplete="off"
            aria-describedby={helpId}
            onChange={(event) => setRiotId(event.target.value)}
          />
        </label>
        <p
          id={helpId}
          className="mb-4 text-xs leading-5 text-slate-500"
        >
          Format Pseudo#TAG, tel qu'affiché dans le client League of Legends.
        </p>
        <label className="mb-4 grid gap-2 text-sm font-medium">
          Région
          <NativeSelect
            className="w-full [&_select]:h-11"
            value={region}
            disabled={isLoading}
            onChange={(event) => setRegion(event.target.value)}
          >
            {RIOT_REGIONS.map((option) => (
              <option
                key={option.value}
                value={option.value}
              >
                {option.label}
              </option>
            ))}
          </NativeSelect>
        </label>
        {mode !== 'rank' && (
          <label className="mb-4 grid gap-2 text-sm font-medium">
            Nombre de résultats
            <NativeSelect
              className="w-full [&_select]:h-11"
              value={count}
              disabled={isLoading}
              onChange={(event) => setCount(Number(event.target.value))}
            >
              <option value={3}>3</option>
              <option value={5}>5</option>
              <option value={10}>10</option>
            </NativeSelect>
          </label>
        )}
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        <Button
          type="button"
          disabled={isLoading}
          onClick={() => void applyAndSave()}
          className="h-11 w-full"
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <LoaderCircle
                className="size-4 animate-spin"
                aria-hidden="true"
              />
              Chargement…
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <Gamepad2
                className="size-4"
                aria-hidden="true"
              />
              Appliquer
            </span>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
