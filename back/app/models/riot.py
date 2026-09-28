from pydantic import BaseModel


class RiotAccount(BaseModel):
    puuid: str
    game_name: str
    tag_line: str


class RankEntry(BaseModel):
    queue_type: str
    tier: str
    rank: str
    league_points: int
    wins: int
    losses: int


class MatchSummary(BaseModel):
    match_id: str
    champion: str
    win: bool
    kills: int
    deaths: int
    assists: int
    game_creation: int
    queue_id: int
    queue_name: str
    game_duration: int
    champion_level: int
    team_position: str
    cs: int
    gold_earned: int
    damage_to_champions: int
    vision_score: int
    summoner_spell_icons: list[str]
    item_icons: list[str]


class ChampionMastery(BaseModel):
    champion_id: int
    champion_name: str
    champion_points: int
    champion_level: int
