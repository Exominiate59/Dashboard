import httpx

from app.core.config import settings
from app.models.riot import ChampionMastery, MatchSummary, RankEntry, RiotAccount

# Platform (per-region) routing -> continent (regional) routing.
# Riot splits its API in two routing families: Account-V1 and Match-V5 live on
# continent hosts, while League-V4 and Champion-Mastery-V4 live on platform hosts.
PLATFORM_TO_CONTINENT = {
    "na1": "americas",
    "br1": "americas",
    "la1": "americas",
    "la2": "americas",
    "oc1": "americas",
    "euw1": "europe",
    "eun1": "europe",
    "tr1": "europe",
    "ru": "europe",
    "kr": "asia",
    "jp1": "asia",
}

DDRAGON_VERSIONS_URL = "https://ddragon.leagueoflegends.com/api/versions.json"
_champion_names: dict[int, str] = {}
_summoner_spell_names: dict[int, str] = {}
_ddragon_version_cache: str | None = None

QUEUE_NAMES = {
    400: "Normale (Draft)",
    420: "Classée Solo/Duo",
    430: "Normale (Aveugle)",
    440: "Classée Flex",
    450: "ARAM",
    490: "Normale (Rapide)",
    700: "Clash",
    900: "URF",
    1700: "Arena",
}


class RiotAccountNotFoundError(Exception):
    pass


class RiotRegionError(Exception):
    pass


class RiotAuthError(Exception):
    pass


class RiotProviderError(Exception):
    pass


def _headers() -> dict[str, str]:
    if not settings.riot_api_key:
        raise RiotAuthError("RIOT_API_KEY is not configured")
    return {"X-Riot-Token": settings.riot_api_key}


def _raise_for_status(response: httpx.Response) -> None:
    if response.status_code in (401, 403):
        raise RiotAuthError(f"Riot API key rejected ({response.status_code})")
    response.raise_for_status()


def _continent(region: str) -> str:
    continent = PLATFORM_TO_CONTINENT.get(region.lower())
    if continent is None:
        raise RiotRegionError(f"Unsupported region: {region}")
    return continent


async def get_account(riot_id: str, region: str) -> RiotAccount:
    if "#" not in riot_id:
        raise RiotAccountNotFoundError
    game_name, tag_line = riot_id.split("#", 1)
    continent = _continent(region)
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                f"https://{continent}.api.riotgames.com/riot/account/v1/accounts"
                f"/by-riot-id/{game_name}/{tag_line}",
                headers=_headers(),
            )
            if response.status_code == 404:
                raise RiotAccountNotFoundError
            _raise_for_status(response)
            data = response.json()
        return RiotAccount(
            puuid=data["puuid"], game_name=data["gameName"], tag_line=data["tagLine"]
        )
    except (
        RiotAccountNotFoundError,
        RiotRegionError,
        RiotAuthError,
        RiotProviderError,
    ):
        raise
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise RiotProviderError from error


async def get_rank(riot_id: str, region: str) -> list[RankEntry]:
    try:
        account = await get_account(riot_id, region)
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                f"https://{region.lower()}.api.riotgames.com/lol/league/v4"
                f"/entries/by-puuid/{account.puuid}",
                headers=_headers(),
            )
            _raise_for_status(response)
            entries = response.json()
        return [
            RankEntry(
                queue_type=entry["queueType"],
                tier=entry["tier"],
                rank=entry["rank"],
                league_points=entry["leaguePoints"],
                wins=entry["wins"],
                losses=entry["losses"],
            )
            for entry in entries
        ]
    except (
        RiotAccountNotFoundError,
        RiotRegionError,
        RiotAuthError,
        RiotProviderError,
    ):
        raise
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise RiotProviderError from error


async def _ddragon_version(client: httpx.AsyncClient) -> str:
    global _ddragon_version_cache
    if _ddragon_version_cache is None:
        versions_response = await client.get(DDRAGON_VERSIONS_URL)
        versions_response.raise_for_status()
        _ddragon_version_cache = versions_response.json()[0]
    return _ddragon_version_cache


async def _champion_name_map(client: httpx.AsyncClient) -> dict[int, str]:
    if _champion_names:
        return _champion_names
    version = await _ddragon_version(client)
    champions_response = await client.get(
        f"https://ddragon.leagueoflegends.com/cdn/{version}/data/en_US/champion.json"
    )
    champions_response.raise_for_status()
    for champion in champions_response.json()["data"].values():
        _champion_names[int(champion["key"])] = champion["name"]
    return _champion_names


async def _summoner_spell_name_map(client: httpx.AsyncClient) -> dict[int, str]:
    if _summoner_spell_names:
        return _summoner_spell_names
    version = await _ddragon_version(client)
    spells_response = await client.get(
        f"https://ddragon.leagueoflegends.com/cdn/{version}/data/en_US/summoner.json"
    )
    spells_response.raise_for_status()
    for spell in spells_response.json()["data"].values():
        _summoner_spell_names[int(spell["key"])] = spell["id"]
    return _summoner_spell_names


def _item_icon_urls(version: str, participant: dict) -> list[str]:
    return [
        f"https://ddragon.leagueoflegends.com/cdn/{version}/img/item/{item_id}.png"
        for slot in range(7)
        if (item_id := participant.get(f"item{slot}", 0))
    ]


def _summoner_spell_icon_urls(
    version: str, participant: dict, spell_names: dict[int, str]
) -> list[str]:
    icons = []
    for slot in (1, 2):
        spell_id = participant.get(f"summoner{slot}Id")
        spell_name = spell_names.get(spell_id) if spell_id is not None else None
        if spell_name:
            icons.append(
                f"https://ddragon.leagueoflegends.com/cdn/{version}/img/spell/{spell_name}.png"
            )
    return icons


async def get_match_history(
    riot_id: str, region: str, count: int
) -> list[MatchSummary]:
    try:
        account = await get_account(riot_id, region)
        continent = _continent(region)
        async with httpx.AsyncClient(timeout=10.0) as client:
            ids_response = await client.get(
                f"https://{continent}.api.riotgames.com/lol/match/v5/matches"
                f"/by-puuid/{account.puuid}/ids",
                params={"count": count},
                headers=_headers(),
            )
            _raise_for_status(ids_response)
            match_ids: list[str] = ids_response.json()

            version = await _ddragon_version(client)
            spell_names = await _summoner_spell_name_map(client)

            summaries: list[MatchSummary] = []
            for match_id in match_ids:
                match_response = await client.get(
                    f"https://{continent}.api.riotgames.com/lol/match/v5"
                    f"/matches/{match_id}",
                    headers=_headers(),
                )
                _raise_for_status(match_response)
                match = match_response.json()
                participant = next(
                    p
                    for p in match["info"]["participants"]
                    if p["puuid"] == account.puuid
                )
                queue_id = match["info"]["queueId"]
                summaries.append(
                    MatchSummary(
                        match_id=match_id,
                        champion=participant["championName"],
                        win=participant["win"],
                        kills=participant["kills"],
                        deaths=participant["deaths"],
                        assists=participant["assists"],
                        game_creation=match["info"]["gameCreation"],
                        queue_id=queue_id,
                        queue_name=QUEUE_NAMES.get(queue_id, f"Queue {queue_id}"),
                        game_duration=match["info"]["gameDuration"],
                        champion_level=participant["champLevel"],
                        team_position=participant.get("teamPosition", ""),
                        cs=participant["totalMinionsKilled"]
                        + participant["neutralMinionsKilled"],
                        gold_earned=participant["goldEarned"],
                        damage_to_champions=participant["totalDamageDealtToChampions"],
                        vision_score=participant["visionScore"],
                        summoner_spell_icons=_summoner_spell_icon_urls(
                            version, participant, spell_names
                        ),
                        item_icons=_item_icon_urls(version, participant),
                    )
                )
        return summaries
    except (
        RiotAccountNotFoundError,
        RiotRegionError,
        RiotAuthError,
        RiotProviderError,
    ):
        raise
    except (httpx.HTTPError, KeyError, TypeError, ValueError, StopIteration) as error:
        raise RiotProviderError from error


async def get_champion_mastery(
    riot_id: str, region: str, count: int
) -> list[ChampionMastery]:
    try:
        account = await get_account(riot_id, region)
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                f"https://{region.lower()}.api.riotgames.com/lol/champion-mastery/v4"
                f"/champion-masteries/by-puuid/{account.puuid}/top",
                params={"count": count},
                headers=_headers(),
            )
            _raise_for_status(response)
            entries = response.json()
            names = await _champion_name_map(client)
        return [
            ChampionMastery(
                champion_id=entry["championId"],
                champion_name=names.get(entry["championId"], "Unknown"),
                champion_points=entry["championPoints"],
                champion_level=entry["championLevel"],
            )
            for entry in entries
        ]
    except (
        RiotAccountNotFoundError,
        RiotRegionError,
        RiotAuthError,
        RiotProviderError,
    ):
        raise
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise RiotProviderError from error
