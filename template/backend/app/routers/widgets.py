"""/widgets — see openapi.yaml operationIds listWidgets, createWidget,
getWidget, updateWidget, deleteWidget, restoreWidget. One router, no service layer on
purpose: stop and write docs/BLOCKERS.md rather than growing a router past
~60 lines.

Every write is logged (`audit: Audit = Depends(get_audit)`,
foundation_backend.audit): the row is added before the route's commit, so
it is saved with the write or not at all.
"""

from datetime import datetime, timezone
from decimal import Decimal
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response
from fastapi.exceptions import RequestValidationError
from sqlalchemy import ColumnElement, case, exists, func
from sqlmodel import col, select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.db import get_session
from app.models import (
    User,
    Widget,
    WidgetCategory,
    WidgetChecklistItem,
    WidgetChecklistState,
    WidgetExtraCategoryLink,
    WidgetStatus,
    WidgetTag,
    WidgetTagLink,
)
from app.openapi_responses import (
    CREATE_RESPONSES,
    DELETE_RESPONSES,
    GET_RESPONSES,
    LIST_RESPONSES,
    VERSIONED_UPDATE_RESPONSES,
)
from foundation_backend.audit import Audit, get_audit, snapshot
from foundation_backend.routers.auth import get_current_user
from foundation_backend.versions import check_version, touch
from app.schemas import DB_ID_MAX, NUL_FREE, DbId, Page, WidgetCreate, WidgetOut, WidgetUpdate

router = APIRouter(tags=["widgets"], dependencies=[Depends(get_current_user)])

# An id the database could hold: one past int4 is a 422, not a 500.
WidgetId = Annotated[int, Path(ge=1, le=DB_ID_MAX)]

def checklist_state_expr() -> ColumnElement[str]:
    """The computed checklistState as SQL, so the list can filter and sort
    on it across pages (a value computed in Python could only order the
    page already fetched). Correlated EXISTS subqueries, the same on
    Postgres and SQLite. Widget.checklist_state is its Python mirror."""
    items = select(WidgetChecklistItem.id).where(WidgetChecklistItem.widget_id == Widget.id)
    open_items = items.where(WidgetChecklistItem.done == False)  # noqa: E712 (SQL, not Python)
    return case(
        (~exists(items), WidgetChecklistState.none.value),
        (exists(open_items), WidgetChecklistState.open.value),
        else_=WidgetChecklistState.complete.value,
    )


def checklist_state_order() -> ColumnElement[int]:
    """The enum's own order (none < open < complete), not alphabetical."""
    state = checklist_state_expr()
    return case(
        (state == WidgetChecklistState.none.value, 0),
        (state == WidgetChecklistState.open.value, 1),
        else_=2,
    )


def status_order() -> ColumnElement[int]:
    """The enum's own order (draft < active < archived) on every database:
    Postgres would sort its native enum so, SQLite and the mocks the names
    alphabetically, unless told."""
    return case(
        *((col(Widget.status) == status, index) for index, status in enumerate(WidgetStatus)),
        else_=len(WidgetStatus),
    )


SORT_COLUMNS: dict[str, Any] = {
    "name": Widget.name,
    "status": status_order(),
    "availableFrom": Widget.available_from,
    "price": Widget.price,
    "checklistState": checklist_state_order(),
}


async def _check_categories_exist(ids: list[int], field: str, session: AsyncSession) -> None:
    # A reference to a missing record is a field error, the same 422 shape
    # as any other (openapi.yaml), never a foreign-key 500 at commit.
    if not ids:
        return
    found = set((await session.exec(select(WidgetCategory.id).where(col(WidgetCategory.id).in_(ids)))).all())
    if missing := [i for i in ids if i not in found]:
        raise RequestValidationError(
            [{"loc": ("body", field), "msg": f"unknown category ids: {missing}", "type": "value_error.foreign_key"}]
        )


async def _check_item_categories_exist(category_ids: list[int], field: str, session: AsyncSession) -> None:
    # A sub-record item's reference: the same check, refused at the item's
    # own path (["body", "pairings", 2, "categoryId"]) so the form binds it
    # to that row. A referenced entity that is per-user also checks the
    # owner here (another user's record is as unknown as a missing one).
    if not category_ids:
        return
    found = set(
        (await session.exec(select(WidgetCategory.id).where(col(WidgetCategory.id).in_(category_ids)))).all()
    )
    if issues := [
        {"loc": ("body", field, index, "categoryId"), "msg": "Category not found", "type": "value_error.foreign_key"}
        for index, category_id in enumerate(category_ids)
        if category_id not in found
    ]:
        raise RequestValidationError(issues)


async def _get_or_404(
    widget_id: int, user: User, session: AsyncSession, *, deleted: bool = False, lock: bool = False
) -> Widget:
    widget = await session.get(Widget, widget_id, with_for_update=lock)
    # Someone else's widget is indistinguishable from a missing one — a 403
    # would confirm the id exists. So is a deleted one (soft delete: it is
    # still in the table, but only restore, with deleted=True, can reach it).
    if widget is None or widget.owner_id != user.id or (widget.deleted_at is not None) != deleted:
        raise HTTPException(status_code=404, detail="Widget not found")
    return widget


@router.get("/widgets", response_model=Page[WidgetOut], responses=LIST_RESPONSES)
async def list_widgets(
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    sort: str | None = Query(
        default=None, pattern=r"^(name|status|availableFrom|price|checklistState):(asc|desc)$"
    ),
    status: WidgetStatus | None = None,
    categoryId: Annotated[int | None, Query(ge=1, le=DB_ID_MAX)] = None,
    search: Annotated[str | None, Query(pattern=NUL_FREE)] = None,
    tags: list[WidgetTag] | None = Query(default=None),
    inStock: bool | None = None,
    checklistState: WidgetChecklistState | None = None,
    extraCategoryIds: list[DbId] | None = Query(default=None),
    deleted: bool = False,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> Page[Widget]:
    stmt = select(Widget).where(Widget.owner_id == user.id)
    # Live widgets, or with deleted=true only the deleted ones (the trash).
    stmt = stmt.where(col(Widget.deleted_at).is_not(None) if deleted else col(Widget.deleted_at).is_(None))
    if status is not None:
        stmt = stmt.where(Widget.status == status)
    if categoryId is not None:
        stmt = stmt.where(Widget.category_id == categoryId)
    if search is not None:
        # autoescape: a search for "%" or "_" matches those characters, not anything.
        stmt = stmt.where(func.lower(Widget.name).contains(search.lower(), autoescape=True))
    if tags:
        # Any of the given tags (openapi.yaml) — a subquery on the join
        # table, identical on Postgres and SQLite.
        tagged = select(WidgetTagLink.widget_id).where(col(WidgetTagLink.tag).in_(tags))
        stmt = stmt.where(col(Widget.id).in_(tagged))
    if inStock is not None:
        stmt = stmt.where(Widget.in_stock == inStock)
    if checklistState is not None:
        stmt = stmt.where(checklist_state_expr() == checklistState.value)
    if extraCategoryIds:
        linked = select(WidgetExtraCategoryLink.widget_id).where(
            col(WidgetExtraCategoryLink.category_id).in_(extraCategoryIds)
        )
        stmt = stmt.where(col(Widget.id).in_(linked))
    total = (await session.exec(select(func.count()).select_from(stmt.subquery()))).one()
    if sort is not None:
        field, direction = sort.split(":")
        column = SORT_COLUMNS[field]
        stmt = stmt.order_by(column.desc() if direction == "desc" else column.asc())
    # Always last, in either direction: without a unique tiebreak, rows that
    # tie (or every row, with no sort) come back in whatever order the
    # database likes, so paging could show a row twice or skip it.
    stmt = stmt.order_by(col(Widget.id).asc())
    stmt = stmt.offset(offset).limit(limit)
    items = (await session.exec(stmt)).all()
    return Page(items=list(items), total=total)


@router.post("/widgets", response_model=WidgetOut, status_code=201, responses=CREATE_RESPONSES)
async def create_widget(
    payload: WidgetCreate,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    audit: Audit = Depends(get_audit),
) -> Widget:
    await _check_categories_exist([payload.category_id], "categoryId", session)
    await _check_categories_exist(payload.extra_category_ids, "extraCategoryIds", session)
    await _check_item_categories_exist([item.category_id for item in payload.pairings], "pairings", session)
    assert user.id is not None
    widget = Widget(
        **payload.model_dump(exclude={"price", "tags", "extra_category_ids", "checklist", "pairings"}),
        price=Decimal(payload.price),
        owner_id=user.id,
    )
    widget.set_tags(payload.tags)
    widget.set_extra_category_ids(payload.extra_category_ids)
    widget.set_checklist([(item.text, item.done) for item in payload.checklist])
    widget.set_pairings([(item.category_id, item.note) for item in payload.pairings])
    session.add(widget)
    # Flushed first, for the id the log names and the values as stored.
    await session.flush()
    await session.refresh(widget)
    assert widget.id is not None
    audit.created("widgets", widget.id, snapshot(WidgetOut, widget))
    await session.commit()
    await session.refresh(widget)
    return widget


@router.get("/widgets/{widget_id}", response_model=WidgetOut, responses=GET_RESPONSES)
async def get_widget(
    widget_id: WidgetId,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> Widget:
    return await _get_or_404(widget_id, user, session)


@router.patch("/widgets/{widget_id}", response_model=WidgetOut, responses=VERSIONED_UPDATE_RESPONSES)
async def update_widget(
    widget_id: WidgetId,
    payload: WidgetUpdate,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    audit: Audit = Depends(get_audit),
) -> Widget:
    # Held until the commit when a version is sent, so two updates built on
    # the same version can't both pass the check (Postgres; SQLite writes
    # one at a time anyway).
    widget = await _get_or_404(widget_id, user, session, lock=payload.base_updated_at is not None)
    before = snapshot(WidgetOut, widget)
    # Only what was sent. WidgetUpdate has already refused a null it can't store.
    updates = payload.model_dump(exclude_unset=True)
    # Built on a version that's no longer the widget's: another writer saved
    # since. A 409, before anything changes.
    check_version(widget.updated_at, updates.pop("base_updated_at", None))
    widget.updated_at = touch()
    if "category_id" in updates:
        await _check_categories_exist([updates["category_id"]], "categoryId", session)
    if "tags" in updates:
        # Sent → replaces the whole set ([] clears it); omitted → unchanged.
        widget.set_tags(updates.pop("tags"))
    if "extra_category_ids" in updates:
        ids = updates.pop("extra_category_ids")
        await _check_categories_exist(ids, "extraCategoryIds", session)
        widget.set_extra_category_ids(ids)
    if "checklist" in updates:
        updates.pop("checklist")
        widget.set_checklist([(item.text, item.done) for item in payload.checklist or []])
    if "pairings" in updates:
        updates.pop("pairings")
        pairings = payload.pairings or []
        await _check_item_categories_exist([item.category_id for item in pairings], "pairings", session)
        widget.set_pairings([(item.category_id, item.note) for item in pairings])
    if "price" in updates:
        updates["price"] = Decimal(updates["price"])
    for field, value in updates.items():
        setattr(widget, field, value)
    session.add(widget)
    # The values as stored (a price rounded, the child rows renumbered),
    # then only what changed is logged.
    await session.flush()
    await session.refresh(widget)
    audit.updated("widgets", widget_id, before, snapshot(WidgetOut, widget))
    await session.commit()
    await session.refresh(widget)
    return widget


@router.delete("/widgets/{widget_id}", status_code=204, responses=DELETE_RESPONSES)
async def delete_widget(
    widget_id: WidgetId,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    audit: Audit = Depends(get_audit),
) -> Response:
    # Soft: the row stays, marked, and comes back with restore.
    widget = await _get_or_404(widget_id, user, session)
    audit.deleted("widgets", widget_id, snapshot(WidgetOut, widget))
    widget.deleted_at = datetime.now(timezone.utc)
    session.add(widget)
    await session.commit()
    return Response(status_code=204)


@router.post("/widgets/{widget_id}/restore", response_model=WidgetOut, responses=GET_RESPONSES)
async def restore_widget(
    widget_id: WidgetId,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    audit: Audit = Depends(get_audit),
) -> Widget:
    widget = await _get_or_404(widget_id, user, session, deleted=True)
    widget.deleted_at = None
    session.add(widget)
    audit.restored("widgets", widget_id, snapshot(WidgetOut, widget))
    await session.commit()
    await session.refresh(widget)
    return widget
