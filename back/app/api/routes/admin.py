from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, HTTPException

from app.core.security import ADMIN_ROLE, CurrentAdmin
from app.db.mongo import get_database
from app.models.user import AdminRoleUpdate, AdminStats, AdminUser

router = APIRouter(prefix="/api/admin", tags=["Administration"])


def _object_id(user_id: str) -> ObjectId:
    try:
        return ObjectId(user_id)
    except InvalidId:
        raise HTTPException(404, "Utilisateur introuvable.") from None


async def _serialize(document: dict) -> AdminUser:
    database = get_database()
    widgets = await database.widget_instances.count_documents(
        {"user_id": document["_id"]}
    )
    services = await database.service_accounts.distinct(
        "service", {"user_id": document["_id"]}
    )
    return AdminUser(
        id=str(document["_id"]),
        username=document["username"],
        email=document.get("email"),
        role=document.get("role", "user"),
        widgets=widgets,
        services=sorted(services),
    )


@router.get("/users", response_model=list[AdminUser])
async def list_users(admin: CurrentAdmin) -> list[AdminUser]:
    cursor = get_database().users.find({}, {"password_hash": 0}).sort("username", 1)
    return [await _serialize(document) async for document in cursor]


@router.patch("/users/{user_id}", response_model=AdminUser)
async def update_role(
    user_id: str, payload: AdminRoleUpdate, admin: CurrentAdmin
) -> AdminUser:
    object_id = _object_id(user_id)

    if object_id == admin["_id"] and payload.role != ADMIN_ROLE:
        raise HTTPException(409, "Vous ne pouvez pas retirer votre propre rôle.")

    database = get_database()
    user = await database.users.find_one({"_id": object_id}, {"password_hash": 0})
    if user is None:
        raise HTTPException(404, "Utilisateur introuvable.")

    await database.users.update_one({"_id": object_id}, {"$set": {"role": payload.role}})
    user["role"] = payload.role
    return await _serialize(user)


@router.delete("/users/{user_id}", status_code=204)
async def delete_user(user_id: str, admin: CurrentAdmin) -> None:
    object_id = _object_id(user_id)

    if object_id == admin["_id"]:
        raise HTTPException(409, "Vous ne pouvez pas supprimer votre propre compte.")

    database = get_database()
    deleted = await database.users.delete_one({"_id": object_id})
    if deleted.deleted_count == 0:
        raise HTTPException(404, "Utilisateur introuvable.")

    await database.widget_instances.delete_many({"user_id": object_id})
    await database.service_accounts.delete_many({"user_id": object_id})
    await database.social_identities.delete_many({"user_id": object_id})
    await database.service_subscriptions.delete_many({"user_id": object_id})


@router.get("/stats", response_model=AdminStats)
async def stats(admin: CurrentAdmin) -> AdminStats:
    database = get_database()
    by_service: dict[str, int] = {}
    pipeline = [{"$group": {"_id": "$service", "count": {"$sum": 1}}}]
    async for row in await database.widget_instances.aggregate(pipeline):
        by_service[row["_id"]] = row["count"]

    return AdminStats(
        users=await database.users.count_documents({}),
        admins=await database.users.count_documents({"role": ADMIN_ROLE}),
        widgets=await database.widget_instances.count_documents({}),
        widgets_by_service=dict(sorted(by_service.items())),
    )
