from typing import Annotated

from fastapi import APIRouter, HTTPException, Query

from app.models.riot import ChampionMastery, MatchSummary, RankEntry
from app.services.riot.client import (
    RiotAccountNotFoundError,
    RiotAuthError,
    RiotProviderError,
    RiotRegionError,
    get_champion_mastery,
    get_match_history,
    get_rank,
)

router = APIRouter(prefix="/api/riot", tags=["Riot"])

RiotIdQuery = Annotated[str, Query(min_length=3, max_length=50, pattern=r"^.+#.+$")]
RegionQuery = Annotated[str, Query(min_length=2, max_length=10)]


@router.get("/rank", response_model=list[RankEntry])
async def rank(riot_id: RiotIdQuery, region: RegionQuery) -> list[RankEntry]:
    try:
        return await get_rank(riot_id, region)
    except RiotAccountNotFoundError as error:
        raise HTTPException(404, "Compte Riot introuvable.") from error
    except RiotRegionError as error:
        raise HTTPException(422, "Région Riot inconnue.") from error
    except RiotAuthError as error:
        raise HTTPException(502, "Clé API Riot invalide ou expirée.") from error
    except RiotProviderError as error:
        raise HTTPException(
            502, "Le service Riot est temporairement indisponible."
        ) from error


@router.get("/matches", response_model=list[MatchSummary])
async def matches(
    riot_id: RiotIdQuery,
    region: RegionQuery,
    count: Annotated[int, Query(ge=1, le=20)] = 5,
) -> list[MatchSummary]:
    try:
        return await get_match_history(riot_id, region, count)
    except RiotAccountNotFoundError as error:
        raise HTTPException(404, "Compte Riot introuvable.") from error
    except RiotRegionError as error:
        raise HTTPException(422, "Région Riot inconnue.") from error
    except RiotAuthError as error:
        raise HTTPException(502, "Clé API Riot invalide ou expirée.") from error
    except RiotProviderError as error:
        raise HTTPException(
            502, "Le service Riot est temporairement indisponible."
        ) from error


@router.get("/mastery", response_model=list[ChampionMastery])
async def mastery(
    riot_id: RiotIdQuery,
    region: RegionQuery,
    count: Annotated[int, Query(ge=1, le=20)] = 5,
) -> list[ChampionMastery]:
    try:
        return await get_champion_mastery(riot_id, region, count)
    except RiotAccountNotFoundError as error:
        raise HTTPException(404, "Compte Riot introuvable.") from error
    except RiotRegionError as error:
        raise HTTPException(422, "Région Riot inconnue.") from error
    except RiotAuthError as error:
        raise HTTPException(502, "Clé API Riot invalide ou expirée.") from error
    except RiotProviderError as error:
        raise HTTPException(
            502, "Le service Riot est temporairement indisponible."
        ) from error
