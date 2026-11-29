"""/push/* (openapi.yaml, the foundation's part): the app's VAPID public
key, and the signed-in user's devices: saved, listed, renamed, sent a test
and deleted.

The browser subscribes with the app's VAPID public key, then hands over
where its push service takes messages and the keys to encrypt them to.
Each row is one device, the signed-in user's, named from its user agent
when first saved. The list never shows an endpoint or a key: a browser
finds its own row by the endpoint's hash. Off unless PUSH_ENABLED (404
then). Sending is push.py's.
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from sqlmodel import col, delete, select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend import config, push, rate_window
from foundation_backend.db import get_session
from foundation_backend.models import User
from foundation_backend.push_models import PushSubscription
from foundation_backend.openapi_responses import NOT_FOUND, RATE_LIMITED, SERVER_ERROR, UNAUTHORIZED, VALIDATION, ResponsesDict
from foundation_backend.routers.auth import get_current_user
from foundation_backend.schemas import (
    HTTPErrorBody,
    PushDeviceOut,
    PushDeviceRenameIn,
    PushPublicKeyOut,
    PushSubscriptionIn,
    PushSubscriptionOut,
    PushTestIn,
)


def require_enabled() -> None:
    if not config.PUSH_ENABLED:
        raise HTTPException(status_code=404, detail="Not Found")


router = APIRouter(tags=["push"], dependencies=[Depends(require_enabled)])

# Devices one user may have subscribed; past it, a new one replaces the
# oldest. Every send goes to each, so the list can't grow without end.
MAX_DEVICES_PER_USER = 20

# Send a Test, per user: enough to try again, never a flood.
TEST_SENDS_PER_MINUTE = 5

BAD_GATEWAY: ResponsesDict = {502: {"model": HTTPErrorBody, "description": "The push service refused the message."}}


def _invalid(field: str, message: str) -> RequestValidationError:
    # FastAPI's own 422 shape, so the gateway shows it like any other.
    return RequestValidationError([{"loc": ["body", field], "msg": message, "type": "value_error"}])


@router.get(
    "/push/public-key",
    response_model=PushPublicKeyOut,
    responses={**UNAUTHORIZED, **NOT_FOUND, **SERVER_ERROR},
)
async def get_push_public_key(_: User = Depends(get_current_user)) -> PushPublicKeyOut:
    return PushPublicKeyOut(public_key=push.vapid_public_key())


@router.post(
    "/push/subscriptions",
    status_code=201,
    response_model=PushSubscriptionOut,
    responses={**UNAUTHORIZED, **NOT_FOUND, **VALIDATION, **SERVER_ERROR},
)
async def save_push_subscription(
    body: PushSubscriptionIn,
    request: Request,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> PushSubscriptionOut:
    problem = push.endpoint_problem(body.endpoint)
    if problem is not None:
        raise _invalid("endpoint", problem)
    problem = push.subscription_key_problem(body.keys.p256dh, body.keys.auth)
    if problem is not None:
        raise _invalid("keys", problem)
    assert user.id is not None
    result = await session.exec(select(PushSubscription).where(col(PushSubscription.endpoint) == body.endpoint))
    row = result.first()
    if row is None:
        row = PushSubscription(user_id=user.id, endpoint=body.endpoint, p256dh="", auth="", created_at=datetime.now(timezone.utc))
    # The same device again: new keys, and the account now signed in on it.
    # Its name and when it was first added stay; a device saved before
    # names gets one now.
    row.user_id = user.id
    row.p256dh = body.keys.p256dh
    row.auth = body.keys.auth
    if row.name is None:
        row.name = push.device_name(request.headers.get("user-agent"))
    session.add(row)
    await session.flush()
    kept = await session.exec(
        select(col(PushSubscription.id))
        .where(col(PushSubscription.user_id) == user.id)
        .order_by(col(PushSubscription.created_at).desc(), col(PushSubscription.id).desc())
        .limit(MAX_DEVICES_PER_USER)
    )
    await session.exec(
        delete(PushSubscription).where(
            col(PushSubscription.user_id) == user.id, col(PushSubscription.id).not_in(kept.all())
        )
    )
    await session.commit()
    await session.refresh(row)
    assert row.id is not None
    return PushSubscriptionOut(id=row.id)


@router.delete(
    "/push/subscriptions/{subscription_id}",
    status_code=204,
    responses={**UNAUTHORIZED, **NOT_FOUND, **SERVER_ERROR},
)
async def delete_push_subscription(
    subscription_id: int,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> Response:
    row = await session.get(PushSubscription, subscription_id)
    # Another user's device is a plain 404, as if it didn't exist.
    if row is None or row.user_id != user.id:
        raise HTTPException(status_code=404, detail="No such subscription.")
    await session.delete(row)
    await session.commit()
    return Response(status_code=204)


def _device(row: PushSubscription) -> PushDeviceOut:
    assert row.id is not None
    return PushDeviceOut(id=row.id, name=row.name, created_at=row.created_at, endpoint_hash=push.endpoint_hash(row.endpoint))


async def _mine(session: AsyncSession, subscription_id: int, user: User) -> PushSubscription:
    row = await session.get(PushSubscription, subscription_id)
    # Another user's device is a plain 404, as if it didn't exist.
    if row is None or row.user_id != user.id:
        raise HTTPException(status_code=404, detail="No such subscription.")
    return row


@router.get(
    "/push/subscriptions",
    response_model=list[PushDeviceOut],
    responses={**UNAUTHORIZED, **NOT_FOUND, **SERVER_ERROR},
)
async def list_push_devices(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> list[PushDeviceOut]:
    result = await session.exec(
        select(PushSubscription)
        .where(col(PushSubscription.user_id) == user.id)
        .order_by(col(PushSubscription.created_at).desc(), col(PushSubscription.id).desc())
    )
    return [_device(row) for row in result.all()]


@router.patch(
    "/push/subscriptions/{subscription_id}",
    response_model=PushDeviceOut,
    responses={**UNAUTHORIZED, **NOT_FOUND, **VALIDATION, **SERVER_ERROR},
)
async def rename_push_device(
    subscription_id: int,
    body: PushDeviceRenameIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> PushDeviceOut:
    name = body.name.strip()
    if not name:
        raise _invalid("name", "A device's name can't be blank.")
    if len(name) > push.MAX_DEVICE_NAME:
        raise _invalid("name", f"A device's name is at most {push.MAX_DEVICE_NAME} characters.")
    row = await _mine(session, subscription_id, user)
    row.name = name
    session.add(row)
    await session.commit()
    await session.refresh(row)
    return _device(row)


@router.post(
    "/push/subscriptions/{subscription_id}/test",
    status_code=204,
    responses={**UNAUTHORIZED, **NOT_FOUND, **VALIDATION, **RATE_LIMITED, **BAD_GATEWAY, **SERVER_ERROR},
)
async def send_test_push(
    subscription_id: int,
    body: PushTestIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> Response:
    wait = rate_window.hit("push-test", str(user.id), TEST_SENDS_PER_MINUTE, 60)
    if wait is not None:
        raise HTTPException(status_code=429, detail="Too many test notifications.", headers={"Retry-After": str(wait)})
    if not push.is_app_path(body.url):
        raise _invalid("url", "The url is a path in the app, starting with one /.")
    row = await _mine(session, subscription_id, user)
    result = await push.send_to_subscription(
        session, row, "Test notification", "Notifications work on this device.", body.url, tag="push-test"
    )
    if result.removed:
        raise HTTPException(status_code=404, detail="This device can't be reached any more.")
    if not result.sent:
        raise HTTPException(status_code=502, detail="The push service didn't take it. Try again later.")
    return Response(status_code=204)
