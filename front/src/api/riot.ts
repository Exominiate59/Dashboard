export const RIOT_REGIONS = [
  { value: 'euw1', label: 'Europe West' },
  { value: 'eun1', label: 'Europe Nordic & East' },
  { value: 'na1', label: 'North America' },
  { value: 'kr', label: 'Korea' },
  { value: 'jp1', label: 'Japan' },
  { value: 'br1', label: 'Brazil' },
  { value: 'la1', label: 'Latin America North' },
  { value: 'la2', label: 'Latin America South' },
  { value: 'oc1', label: 'Oceania' },
  { value: 'tr1', label: 'Turkey' },
  { value: 'ru', label: 'Russia' },
] as const;

function errorFor(response: Response, fallback: string): Error {
  if (response.status === 404) return new Error('Compte Riot introuvable.');
  if (response.status === 422) return new Error('Région Riot inconnue.');
  return new Error(fallback);
}

export type RankEntry = {
  queue_type: string;
  tier: string;
  rank: string;
  league_points: number;
  wins: number;
  losses: number;
};

export async function fetchRank(riotId: string, region: string): Promise<RankEntry[]> {
  const query = new URLSearchParams({ riot_id: riotId, region });
  const response = await fetch(`/api/riot/rank?${query}`);
  if (!response.ok) throw errorFor(response, 'Le classement est indisponible.');
  return response.json();
}

export type MatchSummary = {
  match_id: string;
  champion: string;
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
  game_creation: number;
  queue_id: number;
  queue_name: string;
  game_duration: number;
  champion_level: number;
  team_position: string;
  cs: number;
  gold_earned: number;
  damage_to_champions: number;
  vision_score: number;
  summoner_spell_icons: string[];
  item_icons: string[];
};

const POSITION_LABELS: Record<string, string> = {
  TOP: 'Top',
  JUNGLE: 'Jungle',
  MIDDLE: 'Mid',
  BOTTOM: 'Bot',
  UTILITY: 'Support',
};

export function positionLabel(position: string): string {
  return POSITION_LABELS[position] ?? position;
}

export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes}:${String(remaining).padStart(2, '0')}`;
}

export async function fetchMatchHistory(
  riotId: string,
  region: string,
  count: number,
): Promise<MatchSummary[]> {
  const query = new URLSearchParams({ riot_id: riotId, region, count: String(count) });
  const response = await fetch(`/api/riot/matches?${query}`);
  if (!response.ok) throw errorFor(response, "L'historique des matchs est indisponible.");
  return response.json();
}

export type ChampionMastery = {
  champion_id: number;
  champion_name: string;
  champion_points: number;
  champion_level: number;
};

export async function fetchChampionMastery(
  riotId: string,
  region: string,
  count: number,
): Promise<ChampionMastery[]> {
  const query = new URLSearchParams({ riot_id: riotId, region, count: String(count) });
  const response = await fetch(`/api/riot/mastery?${query}`);
  if (!response.ok) throw errorFor(response, 'La maîtrise des champions est indisponible.');
  return response.json();
}
