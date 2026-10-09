from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, HTTPException

from app.core.security import CurrentUser
from app.db.mongo import get_database
from app.models.widget_instance import (
    WidgetInstanceCreate,
    WidgetInstanceReorder,
    WidgetInstanceResponse,
    WidgetInstanceUpdate,
)
from app.services import subscriptions
from app.services.registry import validate_config

router = APIRouter(prefix="/api/widget-instances", tags=["Widgets"])

def _serialize(document: dict) -> WidgetInstanceResponse:
    return WidgetInstanceResponse(
        id=str(document["_id"]),
        service=document["service"],
        widget=document["widget"],
        config=document["config"],
        refresh_rate=document["refresh_rate"],
        position=document["position"],
    )

async def _get_owned_instance(user_id: ObjectId, instance_id: str) -> dict:
    try:
        object_id = ObjectId(instance_id)
    except InvalidId:
        raise HTTPException(404, "Widget introuvable.") from None

    instance = await get_database().widget_instances.find_one(
        {"_id": object_id, "user_id": user_id}
    )
    if instance is None:
        raise HTTPException(404, "Widget introuvable.")
    return instance

@router.get("", response_model=list[WidgetInstanceResponse])
async def list_instances(user: CurrentUser) -> list[WidgetInstanceResponse]:
    cursor = (
        get_database()
        .widget_instances.find({"user_id": user["_id"]})
        .sort("position", 1)
    )
    return [_serialize(document) async for document in cursor]

@router.post("", status_code=201, response_model=WidgetInstanceResponse)
async def create_instance(
    payload: WidgetInstanceCreate, user: CurrentUser
) -> WidgetInstanceResponse:
    try:
        validate_config(payload.service, payload.widget, payload.config)
    except ValueError as error:
        raise HTTPException(422, str(error)) from None

    if not await subscriptions.is_subscribed(user["_id"], payload.service):
        raise HTTPException(
            403, "Abonnez-vous à ce service avant d'ajouter ses widgets."
        )

    database = get_database()
    last = await database.widget_instances.find_one(
        {"user_id": user["_id"]},
        sort=[("position", -1)],
    )
    next_position = 0 if last is None else last["position"] + 1

    document = {
        "user_id": user["_id"],
        "service": payload.service,
        "widget": payload.widget,
        "config": payload.config,
        "refresh_rate": payload.refresh_rate,
        "position": next_position,
    }
    result = await database.widget_instances.insert_one(document)
    document["_id"] = result.inserted_id
    return _serialize(document)

@router.patch("/{instance_id}", response_model=WidgetInstanceResponse)
async def update_instance(
    instance_id: str, payload: WidgetInstanceUpdate, user: CurrentUser
) -> WidgetInstanceResponse:
    instance = await _get_owned_instance(user["_id"], instance_id)

    updates: dict = {}
    if payload.config is not None:
        try:
            validate_config(instance["service"], instance["widget"], payload.config)
        except ValueError as error:
            raise HTTPException(422, str(error)) from None
        updates["config"] = payload.config
    if payload.refresh_rate is not None:
        updates["refresh_rate"] = payload.refresh_rate

    if updates:
        await get_database().widget_instances.update_one(
            {"_id": instance["_id"]}, {"$set": updates}
        )
        instance.update(updates)

    return _serialize(instance)

@router.delete("/{instance_id}", status_code=204)
async def delete_instance(instance_id: str, user: CurrentUser) -> None:
    instance = await _get_owned_instance(user["_id"], instance_id)
    await get_database().widget_instances.delete_one({"_id": instance["_id"]})

@router.post("/reorder", response_model=list[WidgetInstanceResponse])
async def reorder_instances(
    payload: WidgetInstanceReorder, user: CurrentUser
) -> list[WidgetInstanceResponse]:
    """Enregistre l'ordre du glisser-déposer : la position suit l'ordre des ids reçus."""
    database = get_database()

    try:
        object_ids = [ObjectId(instance_id) for instance_id in payload.ids]
    except InvalidId:
        raise HTTPException(404, "Widget introuvable.") from None

    owned = await database.widget_instances.find(
        {"_id": {"$in": object_ids}, "user_id": user["_id"]}
    ).to_list(length=len(object_ids))
    if len(owned) != len(object_ids):
        raise HTTPException(404, "Widget introuvable.")

    for position, object_id in enumerate(object_ids):
        await database.widget_instances.update_one(
            {"_id": object_id, "user_id": user["_id"]},
            {"$set": {"position": position}},
        )

    cursor = database.widget_instances.find({"user_id": user["_id"]}).sort(
        "position", 1
    )
    return [_serialize(document) async for document in cursor]
