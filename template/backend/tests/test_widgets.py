"""Contract-shape checks — see tests/conftest.py for scope. Not a
replacement for the Postgres-backed run in scripts/check-backend-postgres.sh.
"""

import re
from datetime import datetime, timezone
from collections.abc import AsyncGenerator

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncEngine
from sqlmodel.ext.asyncio.session import AsyncSession

from app.db import get_session
from app.main import app
from app.models import User, Widget, WidgetCategory
from foundation_backend.testing.signed_in import session_cookie


async def test_list_widgets_is_paginated_and_camel_cased(client: AsyncClient) -> None:
    res = await client.get("/api/widgets")
    assert res.status_code == 200
    body = res.json()
    assert body == {"items": [{**body["items"][0], "categoryId": 1}], "total": 1}
    assert body["items"][0]["price"] == "24.99"


async def test_create_widget_formats_price_as_two_decimal_string(client: AsyncClient) -> None:
    res = await client.post(
        "/api/widgets",
        json={
            "name": "Desk Lamp",
            "categoryId": 1,
            "status": "draft",
            "availableFrom": "2026-05-01T00:00:00Z",
            "assigneeEmail": None,
            "price": "9.50",
            "description": "A lamp.",
        },
    )
    assert res.status_code == 201
    assert res.json()["price"] == "9.50"


async def test_create_widget_rejects_malformed_price_with_field_errors(client: AsyncClient) -> None:
    res = await client.post(
        "/api/widgets",
        json={
            "name": "Bad Widget",
            "categoryId": 1,
            "status": "draft",
            "availableFrom": "2026-05-01T00:00:00Z",
            "price": "9.5",
            "description": "d",
        },
    )
    assert res.status_code == 422
    detail = res.json()["detail"]
    assert any(issue["loc"][-1] == "price" for issue in detail)


async def test_get_missing_widget_returns_404_http_error_body(client: AsyncClient) -> None:
    res = await client.get("/api/widgets/999")
    assert res.status_code == 404
    assert res.json() == {"detail": "Widget not found"}


async def test_delete_widget_returns_204_then_404(client: AsyncClient) -> None:
    res = await client.delete("/api/widgets/1")
    assert res.status_code == 204
    res = await client.get("/api/widgets/1")
    assert res.status_code == 404
    # Gone to every other call, too: deleting it again, or changing it.
    assert (await client.delete("/api/widgets/1")).status_code == 404
    assert (await client.patch("/api/widgets/1", json={"name": "x"})).status_code == 404


async def test_delete_is_soft_and_restore_brings_the_widget_back(client: AsyncClient, session: AsyncSession) -> None:
    before = (await client.get("/api/widgets/1")).json()
    assert (await client.delete("/api/widgets/1")).status_code == 204
    widget = await session.get(Widget, 1)
    assert widget is not None  # the row stays
    assert widget.deleted_at is not None

    assert (await client.get("/api/widgets")).json()["total"] == 0
    trash = (await client.get("/api/widgets?deleted=true")).json()
    assert [w["id"] for w in trash["items"]] == [1]

    restored = await client.post("/api/widgets/1/restore")
    assert restored.status_code == 200
    assert restored.json() == before
    await session.refresh(widget)
    assert widget.deleted_at is None
    assert (await client.get("/api/widgets")).json()["total"] == 1
    assert (await client.get("/api/widgets?deleted=true")).json() == {"items": [], "total": 0}
    # Only a deleted widget can be restored.
    assert (await client.post("/api/widgets/1/restore")).status_code == 404
    assert (await client.post("/api/widgets/999/restore")).status_code == 404


async def test_another_users_deleted_widget_cannot_be_listed_or_restored(
    other_user_client: AsyncClient, session: AsyncSession
) -> None:
    widget = await session.get(Widget, 1)
    assert widget is not None
    widget.deleted_at = datetime(2026, 1, 2, tzinfo=timezone.utc)
    session.add(widget)
    await session.commit()
    assert (await other_user_client.get("/api/widgets?deleted=true")).json() == {"items": [], "total": 0}
    res = await other_user_client.post("/api/widgets/1/restore")
    assert res.status_code == 404
    assert res.json() == {"detail": "Widget not found"}
    await session.refresh(widget)
    assert widget.deleted_at is not None


@pytest_asyncio.fixture
async def other_user_client(session: AsyncSession) -> AsyncGenerator[AsyncClient, None]:
    """Same as `client`, but authenticated as a second user who owns nothing."""
    session.add(User(id=2, email="other@example.com", name="Other User", password_hash="unused"))
    await session.commit()

    async def override_get_session() -> AsyncGenerator[AsyncSession, None]:
        yield session

    cookies = await session_cookie(session, 2)
    app.dependency_overrides[get_session] = override_get_session
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test", cookies=cookies) as ac:
        yield ac
    app.dependency_overrides.clear()


async def test_widgets_are_invisible_to_other_users(other_user_client: AsyncClient) -> None:
    res = await other_user_client.get("/api/widgets")
    assert res.json() == {"items": [], "total": 0}
    for method in ("GET", "PATCH", "DELETE"):
        res = await other_user_client.request(method, "/api/widgets/1", json={"name": "x"} if method == "PATCH" else None)
        assert res.status_code == 404, method
        assert res.json() == {"detail": "Widget not found"}


async def test_created_widget_belongs_to_its_creator(other_user_client: AsyncClient, session: AsyncSession) -> None:
    res = await other_user_client.post(
        "/api/widgets",
        json={
            "name": "Mine",
            "categoryId": 1,
            "availableFrom": "2026-05-01T00:00:00Z",
            "price": "1.00",
            "description": "d",
        },
    )
    assert res.status_code == 201
    widget = await session.get(Widget, res.json()["id"])
    assert widget is not None and widget.owner_id == 2
    listed = (await other_user_client.get("/api/widgets")).json()
    assert [w["name"] for w in listed["items"]] == ["Mine"]


# --- tags: the multi-choice field (Phase G) ---------------------------------

_NEW_WIDGET = {
    "name": "Tagged",
    "categoryId": 1,
    "status": "draft",
    "availableFrom": "2026-05-01T00:00:00Z",
    "price": "1.00",
    "description": "d",
}


async def test_tags_default_to_empty_and_are_always_present_on_read(client: AsyncClient) -> None:
    created = await client.post("/api/widgets", json=_NEW_WIDGET)
    assert created.status_code == 201
    assert created.json()["tags"] == []
    listed = (await client.get("/api/widgets")).json()["items"]
    assert all(item["tags"] == [] for item in listed)


async def test_tags_are_returned_in_display_order(client: AsyncClient) -> None:
    res = await client.post("/api/widgets", json={**_NEW_WIDGET, "tags": ["featured", "fragile"]})
    assert res.status_code == 201
    assert res.json()["tags"] == ["fragile", "featured"]


async def test_patch_tags_replaces_clears_or_leaves_the_set(client: AsyncClient) -> None:
    widget_id = (await client.post("/api/widgets", json={**_NEW_WIDGET, "tags": ["bulky"]})).json()["id"]

    replaced = await client.patch(f"/api/widgets/{widget_id}", json={"tags": ["seasonal", "featured"]})
    assert replaced.json()["tags"] == ["seasonal", "featured"]

    untouched = await client.patch(f"/api/widgets/{widget_id}", json={"name": "Renamed"})
    assert untouched.json()["tags"] == ["seasonal", "featured"]

    cleared = await client.patch(f"/api/widgets/{widget_id}", json={"tags": []})
    assert cleared.json()["tags"] == []


async def test_tags_filter_matches_any_of_the_given_tags(client: AsyncClient) -> None:
    await client.post("/api/widgets", json={**_NEW_WIDGET, "name": "A", "tags": ["fragile"]})
    await client.post("/api/widgets", json={**_NEW_WIDGET, "name": "B", "tags": ["bulky", "seasonal"]})
    await client.post("/api/widgets", json={**_NEW_WIDGET, "name": "C", "tags": ["featured"]})

    res = await client.get("/api/widgets", params=[("tags", "fragile"), ("tags", "seasonal")])
    names = sorted(item["name"] for item in res.json()["items"])
    assert names == ["A", "B"]
    assert res.json()["total"] == 2


async def test_duplicate_or_unknown_tags_are_field_errors(client: AsyncClient) -> None:
    duplicate = await client.post("/api/widgets", json={**_NEW_WIDGET, "tags": ["bulky", "bulky"]})
    assert duplicate.status_code == 422
    assert any(item["loc"][-1] == "tags" for item in duplicate.json()["detail"])

    unknown = await client.post("/api/widgets", json={**_NEW_WIDGET, "tags": ["nope"]})
    assert unknown.status_code == 422
    assert any("tags" in item["loc"] for item in unknown.json()["detail"])


async def test_deleting_a_tagged_widget_removes_its_tags(client: AsyncClient) -> None:
    widget_id = (await client.post("/api/widgets", json={**_NEW_WIDGET, "tags": ["bulky"]})).json()["id"]
    assert (await client.delete(f"/api/widgets/{widget_id}")).status_code == 204
    res = await client.get("/api/widgets", params={"tags": "bulky"})
    assert res.json()["total"] == 0


# --- inStock: the yes/no field --------------------------------------


async def test_in_stock_defaults_to_true_and_is_always_present_on_read(client: AsyncClient) -> None:
    created = await client.post("/api/widgets", json=_NEW_WIDGET)
    assert created.status_code == 201
    assert created.json()["inStock"] is True
    listed = (await client.get("/api/widgets")).json()["items"]
    assert all(isinstance(item["inStock"], bool) for item in listed)


async def test_patch_in_stock_sets_or_leaves_it(client: AsyncClient) -> None:
    widget_id = (await client.post("/api/widgets", json={**_NEW_WIDGET, "inStock": False})).json()["id"]
    untouched = await client.patch(f"/api/widgets/{widget_id}", json={"name": "Renamed"})
    assert untouched.json()["inStock"] is False
    flipped = await client.patch(f"/api/widgets/{widget_id}", json={"inStock": True})
    assert flipped.json()["inStock"] is True


async def test_in_stock_filter_matches_exactly(client: AsyncClient) -> None:
    await client.post("/api/widgets", json={**_NEW_WIDGET, "name": "Out", "inStock": False})
    out_of_stock = (await client.get("/api/widgets", params={"inStock": "false"})).json()
    assert [w["name"] for w in out_of_stock["items"]] == ["Out"]
    in_stock = (await client.get("/api/widgets", params={"inStock": "true"})).json()
    assert "Out" not in [w["name"] for w in in_stock["items"]]
    assert in_stock["total"] >= 1


async def test_null_or_non_boolean_in_stock_is_a_field_error(client: AsyncClient) -> None:
    widget_id = (await client.post("/api/widgets", json=_NEW_WIDGET)).json()["id"]
    null = await client.patch(f"/api/widgets/{widget_id}", json={"inStock": None})
    assert null.status_code == 422
    assert any(item["loc"][-1] == "inStock" for item in null.json()["detail"])

    garbage = await client.post("/api/widgets", json={**_NEW_WIDGET, "inStock": "maybe"})
    assert garbage.status_code == 422
    assert any(item["loc"][-1] == "inStock" for item in garbage.json()["detail"])


# --- extraCategoryIds: the multi-reference field --------------------


async def _add_categories(session: AsyncSession) -> None:
    session.add(WidgetCategory(id=2, name="Furniture"))
    session.add(WidgetCategory(id=3, name="Stationery"))
    await session.commit()


async def test_extra_categories_default_to_empty_and_read_back_ascending(
    client: AsyncClient, session: AsyncSession
) -> None:
    await _add_categories(session)
    empty = await client.post("/api/widgets", json=_NEW_WIDGET)
    assert empty.json()["extraCategoryIds"] == []
    linked = await client.post("/api/widgets", json={**_NEW_WIDGET, "extraCategoryIds": [3, 1]})
    assert linked.status_code == 201
    assert linked.json()["extraCategoryIds"] == [1, 3]


async def test_patch_extra_categories_replaces_clears_or_leaves_the_set(
    client: AsyncClient, session: AsyncSession
) -> None:
    await _add_categories(session)
    widget_id = (await client.post("/api/widgets", json={**_NEW_WIDGET, "extraCategoryIds": [2]})).json()["id"]
    replaced = await client.patch(f"/api/widgets/{widget_id}", json={"extraCategoryIds": [1, 3]})
    assert replaced.json()["extraCategoryIds"] == [1, 3]
    untouched = await client.patch(f"/api/widgets/{widget_id}", json={"name": "Renamed"})
    assert untouched.json()["extraCategoryIds"] == [1, 3]
    cleared = await client.patch(f"/api/widgets/{widget_id}", json={"extraCategoryIds": []})
    assert cleared.json()["extraCategoryIds"] == []


async def test_extra_categories_filter_matches_any_of_the_given_ids(
    client: AsyncClient, session: AsyncSession
) -> None:
    await _add_categories(session)
    await client.post("/api/widgets", json={**_NEW_WIDGET, "name": "A", "extraCategoryIds": [2]})
    await client.post("/api/widgets", json={**_NEW_WIDGET, "name": "B", "extraCategoryIds": [3]})
    await client.post("/api/widgets", json={**_NEW_WIDGET, "name": "C"})
    res = await client.get("/api/widgets", params=[("extraCategoryIds", "2"), ("extraCategoryIds", "3")])
    assert sorted(w["name"] for w in res.json()["items"]) == ["A", "B"]


async def test_unknown_duplicate_or_null_extra_categories_are_field_errors(
    client: AsyncClient, session: AsyncSession
) -> None:
    await _add_categories(session)
    unknown = await client.post("/api/widgets", json={**_NEW_WIDGET, "extraCategoryIds": [1, 99]})
    assert unknown.status_code == 422
    assert any(item["loc"][-1] == "extraCategoryIds" for item in unknown.json()["detail"])

    duplicate = await client.post("/api/widgets", json={**_NEW_WIDGET, "extraCategoryIds": [2, 2]})
    assert duplicate.status_code == 422
    assert any(item["loc"][-1] == "extraCategoryIds" for item in duplicate.json()["detail"])

    widget_id = (await client.post("/api/widgets", json=_NEW_WIDGET)).json()["id"]
    unknown_patch = await client.patch(f"/api/widgets/{widget_id}", json={"extraCategoryIds": [42]})
    assert unknown_patch.status_code == 422
    null = await client.patch(f"/api/widgets/{widget_id}", json={"extraCategoryIds": None})
    assert null.status_code == 422


async def test_categories_by_ids_returns_exactly_those_ignoring_unknown(
    client: AsyncClient, session: AsyncSession
) -> None:
    await _add_categories(session)
    res = await client.get("/api/widget-categories", params=[("ids", "3"), ("ids", "1"), ("ids", "99")])
    assert res.status_code == 200
    assert sorted(c["id"] for c in res.json()) == [1, 3]


async def test_categories_by_ids_returns_every_one_past_the_default_limit(
    client: AsyncClient, session: AsyncSession
) -> None:
    # The list's default limit (20) is a search's: a lookup of 25 ids names all 25.
    for n in range(2, 27):
        session.add(WidgetCategory(id=n, name=f"Category {n:02}"))
    await session.commit()
    ids = list(range(1, 27))
    res = await client.get("/api/widget-categories", params=[("ids", str(i)) for i in ids])
    assert res.status_code == 200
    assert sorted(c["id"] for c in res.json()) == ids
    # A search keeps its limit, in name order.
    searched = (await client.get("/api/widget-categories", params={"search": "category"})).json()
    assert [c["name"] for c in searched] == [f"Category {n:02}" for n in range(2, 22)]


# --- checklist: the sub-records pattern -----------------------------


async def test_checklist_defaults_to_empty_and_keeps_the_order_saved(client: AsyncClient) -> None:
    empty = await client.post("/api/widgets", json=_NEW_WIDGET)
    assert empty.json()["checklist"] == []
    items = [{"text": "Second?", "done": False}, {"text": "First", "done": True}]
    created = await client.post("/api/widgets", json={**_NEW_WIDGET, "checklist": items})
    assert created.status_code == 201
    assert created.json()["checklist"] == items
    fetched = await client.get(f"/api/widgets/{created.json()['id']}")
    assert fetched.json()["checklist"] == items


async def test_patch_checklist_replaces_reorders_clears_or_leaves_it(client: AsyncClient) -> None:
    a, b = {"text": "A", "done": False}, {"text": "B", "done": True}
    widget_id = (await client.post("/api/widgets", json={**_NEW_WIDGET, "checklist": [a, b]})).json()["id"]
    reordered = await client.patch(f"/api/widgets/{widget_id}", json={"checklist": [b, a]})
    assert reordered.json()["checklist"] == [b, a]
    untouched = await client.patch(f"/api/widgets/{widget_id}", json={"name": "Renamed"})
    assert untouched.json()["checklist"] == [b, a]
    cleared = await client.patch(f"/api/widgets/{widget_id}", json={"checklist": []})
    assert cleared.json()["checklist"] == []


async def test_checklist_text_is_trimmed_and_blank_is_a_field_error_on_that_item(client: AsyncClient) -> None:
    trimmed = await client.post("/api/widgets", json={**_NEW_WIDGET, "checklist": [{"text": "  Tidy  ", "done": False}]})
    assert trimmed.json()["checklist"] == [{"text": "Tidy", "done": False}]

    blank = await client.post(
        "/api/widgets",
        json={**_NEW_WIDGET, "checklist": [{"text": "Fine", "done": False}, {"text": "   ", "done": False}]},
    )
    assert blank.status_code == 422
    assert any(item["loc"] == ["body", "checklist", 1, "text"] for item in blank.json()["detail"])


async def test_too_many_or_null_checklist_items_are_field_errors(client: AsyncClient) -> None:
    too_many = [{"text": f"Item {i}", "done": False} for i in range(51)]
    res = await client.post("/api/widgets", json={**_NEW_WIDGET, "checklist": too_many})
    assert res.status_code == 422
    assert any(item["loc"][-1] == "checklist" for item in res.json()["detail"])

    widget_id = (await client.post("/api/widgets", json=_NEW_WIDGET)).json()["id"]
    null = await client.patch(f"/api/widgets/{widget_id}", json={"checklist": None})
    assert null.status_code == 422


async def test_a_deleted_widget_keeps_its_checklist_for_restore(client: AsyncClient) -> None:
    created = (
        await client.post("/api/widgets", json={**_NEW_WIDGET, "checklist": [{"text": "Back soon", "done": False}]})
    ).json()
    assert (await client.delete(f"/api/widgets/{created['id']}")).status_code == 204
    restored = await client.post(f"/api/widgets/{created['id']}/restore")
    assert restored.json()["checklist"] == created["checklist"]


# --- pairings: sub-records whose items hold a reference ------------


async def test_pairings_default_to_empty_and_keep_the_order_saved_with_repeats(
    client: AsyncClient, session: AsyncSession
) -> None:
    await _add_categories(session)
    empty = await client.post("/api/widgets", json=_NEW_WIDGET)
    assert empty.json()["pairings"] == []
    items = [{"categoryId": 2, "note": ""}, {"categoryId": 1, "note": "Desk sets"}, {"categoryId": 2, "note": "Again"}]
    created = await client.post("/api/widgets", json={**_NEW_WIDGET, "pairings": items})
    assert created.status_code == 201
    assert created.json()["pairings"] == items
    fetched = await client.get(f"/api/widgets/{created.json()['id']}")
    assert fetched.json()["pairings"] == items


async def test_patch_pairings_replaces_reorders_clears_or_leaves_them(
    client: AsyncClient, session: AsyncSession
) -> None:
    await _add_categories(session)
    a, b = {"categoryId": 1, "note": "A"}, {"categoryId": 2, "note": "B"}
    widget_id = (await client.post("/api/widgets", json={**_NEW_WIDGET, "pairings": [a, b]})).json()["id"]
    reordered = await client.patch(f"/api/widgets/{widget_id}", json={"pairings": [b, a]})
    assert reordered.json()["pairings"] == [b, a]
    untouched = await client.patch(f"/api/widgets/{widget_id}", json={"name": "Renamed"})
    assert untouched.json()["pairings"] == [b, a]
    cleared = await client.patch(f"/api/widgets/{widget_id}", json={"pairings": []})
    assert cleared.json()["pairings"] == []


async def test_pairing_notes_are_trimmed_and_too_long_is_a_field_error_on_that_item(client: AsyncClient) -> None:
    trimmed = await client.post("/api/widgets", json={**_NEW_WIDGET, "pairings": [{"categoryId": 1, "note": "  Tidy  "}]})
    assert trimmed.json()["pairings"] == [{"categoryId": 1, "note": "Tidy"}]
    long = await client.post(
        "/api/widgets",
        json={**_NEW_WIDGET, "pairings": [{"categoryId": 1, "note": ""}, {"categoryId": 1, "note": "x" * 101}]},
    )
    assert long.status_code == 422
    assert any(item["loc"] == ["body", "pairings", 1, "note"] for item in long.json()["detail"])


async def test_an_unknown_category_in_a_pairing_is_a_422_at_that_item_never_a_500(client: AsyncClient) -> None:
    # Create and update alike: the reference is checked before anything is
    # saved, and the error is keyed to the item's own path.
    pairings = [{"categoryId": 1, "note": ""}, {"categoryId": 1, "note": ""}, {"categoryId": 999, "note": ""}]
    created = await client.post("/api/widgets", json={**_NEW_WIDGET, "pairings": pairings})
    assert created.status_code == 422
    assert [item["loc"] for item in created.json()["detail"]] == [["body", "pairings", 2, "categoryId"]]

    widget_id = (await client.post("/api/widgets", json=_NEW_WIDGET)).json()["id"]
    updated = await client.patch(f"/api/widgets/{widget_id}", json={"pairings": pairings})
    assert updated.status_code == 422
    assert [item["loc"] for item in updated.json()["detail"]] == [["body", "pairings", 2, "categoryId"]]
    assert (await client.get(f"/api/widgets/{widget_id}")).json()["pairings"] == []


async def test_too_many_null_or_idless_pairings_are_field_errors(client: AsyncClient) -> None:
    too_many = [{"categoryId": 1, "note": ""}] * 21
    res = await client.post("/api/widgets", json={**_NEW_WIDGET, "pairings": too_many})
    assert res.status_code == 422
    assert any(item["loc"][-1] == "pairings" for item in res.json()["detail"])
    widget_id = (await client.post("/api/widgets", json=_NEW_WIDGET)).json()["id"]
    null = await client.patch(f"/api/widgets/{widget_id}", json={"pairings": None})
    assert null.status_code == 422
    assert [item["loc"] for item in null.json()["detail"]] == [["body", "pairings"]]
    idless = await client.patch(f"/api/widgets/{widget_id}", json={"pairings": [{"note": "No category"}]})
    assert idless.status_code == 422
    assert any(item["loc"] == ["body", "pairings", 0, "categoryId"] for item in idless.json()["detail"])


# --- checklistState: the computed, read-only field ------------------

_STATES = {
    "Empty": [],
    "Half": [{"text": "a", "done": True}, {"text": "b", "done": False}],
    "AllDone": [{"text": "a", "done": True}],
}


async def _make_state_widgets(client: AsyncClient) -> None:
    for name, checklist in _STATES.items():
        await client.post("/api/widgets", json={**_NEW_WIDGET, "name": name, "checklist": checklist})


async def test_checklist_state_is_computed_on_every_read(client: AsyncClient) -> None:
    created = await client.post("/api/widgets", json={**_NEW_WIDGET, "checklist": _STATES["Half"]})
    assert created.json()["checklistState"] == "open"
    widget_id = created.json()["id"]
    ticked = await client.patch(
        f"/api/widgets/{widget_id}", json={"checklist": [{"text": "a", "done": True}, {"text": "b", "done": True}]}
    )
    assert ticked.json()["checklistState"] == "complete"
    cleared = await client.patch(f"/api/widgets/{widget_id}", json={"checklist": []})
    assert cleared.json()["checklistState"] == "none"


async def test_checklist_state_sent_by_a_client_is_ignored(client: AsyncClient) -> None:
    res = await client.post("/api/widgets", json={**_NEW_WIDGET, "checklistState": "complete"})
    assert res.status_code == 201
    assert res.json()["checklistState"] == "none"


async def test_filter_and_python_agree_on_every_state(client: AsyncClient) -> None:
    # The SQL expression (filter, sort) and the Python property (the value
    # each widget reads back with) must never disagree.
    await _make_state_widgets(client)
    for state in ("none", "open", "complete"):
        res = (await client.get("/api/widgets", params={"checklistState": state, "limit": 100})).json()
        assert res["items"], state
        assert all(item["checklistState"] == state for item in res["items"]), state
    everything = (await client.get("/api/widgets", params={"limit": 100})).json()
    by_state = 0
    for state in ("none", "open", "complete"):
        by_state += (await client.get("/api/widgets", params={"checklistState": state, "limit": 100})).json()["total"]
    assert by_state == everything["total"]


async def test_sort_by_checklist_state_uses_the_enum_order_not_alphabetical(client: AsyncClient) -> None:
    await _make_state_widgets(client)
    names = {"Empty", "Half", "AllDone"}
    asc = [w["name"] for w in (await client.get("/api/widgets", params={"sort": "checklistState:asc", "limit": 100})).json()["items"] if w["name"] in names]
    assert asc == ["Empty", "Half", "AllDone"]
    desc = [w["name"] for w in (await client.get("/api/widgets", params={"sort": "checklistState:desc", "limit": 100})).json()["items"] if w["name"] in names]
    assert desc == ["AllDone", "Half", "Empty"]


async def test_sort_by_status_uses_the_enum_order_not_alphabetical(client: AsyncClient) -> None:
    # Postgres sorts its native enum in declaration order, SQLite the names
    # alphabetically: the router says the order, so both agree.
    for status in ("archived", "active", "draft"):
        res = await client.post("/api/widgets", json={**_NEW_WIDGET, "name": f"S-{status}", "status": status})
        assert res.status_code == 201
    names: dict[str, list[str]] = {}
    for sort in ("status:asc", "status:desc"):
        page = (await client.get("/api/widgets", params={"sort": sort, "limit": 100})).json()["items"]
        names[sort] = [w["name"] for w in page if w["name"].startswith("S-")]
    assert names["status:asc"] == ["S-draft", "S-active", "S-archived"]
    assert names["status:desc"] == ["S-archived", "S-active", "S-draft"]


# --- bounds: what Postgres can't store is a 422, never a 500 ---


async def test_a_price_past_the_column_is_a_422(client: AsyncClient) -> None:
    # Numeric(10, 2): 8 digits before the point.
    assert (await client.post("/api/widgets", json={**_NEW_WIDGET, "price": "99999999.99"})).status_code == 201
    res = await client.post("/api/widgets", json={**_NEW_WIDGET, "price": "100000000.00"})
    assert res.status_code == 422
    assert [item["loc"] for item in res.json()["detail"]] == [["body", "price"]]
    patched = await client.patch("/api/widgets/1", json={"price": "123456789.00"})
    assert patched.status_code == 422


@pytest.mark.parametrize(
    ("method", "url", "body"),
    [
        ("GET", "/api/widgets/2147483648", None),
        ("PATCH", "/api/widgets/2147483648", {"name": "x"}),
        ("DELETE", "/api/widgets/2147483648", None),
        ("POST", "/api/widgets/2147483648/restore", None),
        ("GET", "/api/widgets?categoryId=2147483648", None),
        ("GET", "/api/widgets?extraCategoryIds=2147483648", None),
        ("GET", "/api/widget-categories?ids=2147483648", None),
        ("GET", "/api/files/2147483648", None),
        ("POST", "/api/widgets", {**_NEW_WIDGET, "categoryId": 2147483648}),
        ("POST", "/api/widgets", {**_NEW_WIDGET, "extraCategoryIds": [2147483648]}),
        ("POST", "/api/widgets", {**_NEW_WIDGET, "pairings": [{"categoryId": 2147483648, "note": ""}]}),
        ("PATCH", "/api/widgets/1", {"categoryId": 2147483648}),
    ],
)
async def test_an_id_past_int4_is_a_422(client: AsyncClient, method: str, url: str, body: object) -> None:
    res = await client.request(method, url, json=body)
    assert res.status_code == 422, res.text


@pytest.mark.parametrize(
    "body",
    [
        {"name": "a\x00b"},
        {"description": "a\x00b"},
        {"checklist": [{"text": "a\x00b", "done": False}]},
        {"pairings": [{"categoryId": 1, "note": "a\x00b"}]},
    ],
)
async def test_a_nul_character_is_a_422(client: AsyncClient, body: dict[str, object]) -> None:
    created = await client.post("/api/widgets", json={**_NEW_WIDGET, **body})
    assert created.status_code == 422, created.text
    assert (await client.patch("/api/widgets/1", json=body)).status_code == 422
    assert (await client.get("/api/widgets/1")).json()["name"] == "Wireless Mouse"


@pytest.mark.parametrize("url", ["/api/widgets?search=a%00b", "/api/widget-categories?search=a%00b"])
async def test_a_nul_in_a_search_is_a_422(client: AsyncClient, url: str) -> None:
    assert (await client.get(url)).status_code == 422


# --- PATCH null, unknown references, stable paging, search ---


@pytest.mark.parametrize(
    "field",
    ["name", "categoryId", "status", "availableFrom", "price", "description", "tags", "inStock", "extraCategoryIds", "checklist"],
)
async def test_null_for_a_field_that_cant_be_empty_is_a_422_on_that_field(client: AsyncClient, field: str) -> None:
    res = await client.patch("/api/widgets/1", json={field: None})
    assert res.status_code == 422
    assert [item["loc"] for item in res.json()["detail"]] == [["body", field]]
    # Nothing was written.
    assert (await client.get("/api/widgets/1")).json()["name"] == "Wireless Mouse"


async def test_null_assignee_email_clears_it(client: AsyncClient) -> None:
    res = await client.patch("/api/widgets/1", json={"assigneeEmail": None})
    assert res.status_code == 200
    assert res.json()["assigneeEmail"] is None


async def test_unknown_category_id_is_a_422_on_create_and_patch(client: AsyncClient) -> None:
    created = await client.post("/api/widgets", json={**_NEW_WIDGET, "categoryId": 999})
    assert created.status_code == 422
    assert [item["loc"] for item in created.json()["detail"]] == [["body", "categoryId"]]

    patched = await client.patch("/api/widgets/1", json={"categoryId": 999})
    assert patched.status_code == 422
    assert [item["loc"] for item in patched.json()["detail"]] == [["body", "categoryId"]]
    assert (await client.get("/api/widgets/1")).json()["categoryId"] == 1


@pytest.mark.parametrize("sort", [None, "status:asc", "status:desc", "price:asc", "price:desc", "checklistState:desc"])
async def test_paging_through_ties_sees_every_widget_exactly_once(
    client: AsyncClient, session: AsyncSession, sort: str | None
) -> None:
    # Six widgets with one status, one price and an empty checklist: every
    # sort above is all ties, so only the id tiebreak orders them.
    for n in range(5):
        res = await client.post("/api/widgets", json={**_NEW_WIDGET, "name": f"Tie {n}", "status": "active", "price": "24.99"})
        assert res.status_code == 201
    # SQLite happens to return ties in insertion order even with no
    # tiebreak, so the ids alone can't catch a missing one (Postgres can
    # return them in any order). The SQL can.
    statements: list[str] = []
    assert session.bind is not None
    engine = session.bind.sync_engine if isinstance(session.bind, AsyncEngine) else session.bind
    event.listen(engine, "before_cursor_execute", lambda _c, _cur, statement, *_: statements.append(statement))
    params = {"limit": 1} | ({"sort": sort} if sort else {})
    seen = []
    for offset in range(6):
        page = (await client.get("/api/widgets", params={**params, "offset": offset})).json()
        assert page["total"] == 6
        seen += [item["id"] for item in page["items"]]
    assert seen == sorted(seen)
    assert len(set(seen)) == 6
    listed = [s for s in statements if "LIMIT" in s]
    assert listed and all(re.search(r"ORDER BY .*widgets\.id ASC\s+LIMIT", s, re.S) for s in listed)


async def test_search_matches_like_wildcards_literally(client: AsyncClient, session: AsyncSession) -> None:
    await client.post("/api/widgets", json={**_NEW_WIDGET, "name": "100% cotton"})
    await client.post("/api/widgets", json={**_NEW_WIDGET, "name": "snake_case"})
    percent = (await client.get("/api/widgets", params={"search": "%"})).json()["items"]
    assert [w["name"] for w in percent] == ["100% cotton"]
    underscore = (await client.get("/api/widgets", params={"search": "_"})).json()["items"]
    assert [w["name"] for w in underscore] == ["snake_case"]

    session.add(WidgetCategory(id=2, name="50% off"))
    await session.commit()
    categories = (await client.get("/api/widget-categories", params={"search": "%"})).json()
    assert [c["name"] for c in categories] == ["50% off"]


# Two writers: an update built
# on a version that's no longer the widget's is a 409, and nothing is written.
async def test_an_update_with_the_current_version_saves_and_moves_it(client: AsyncClient) -> None:
    before = (await client.get("/api/widgets/1")).json()
    res = await client.patch("/api/widgets/1", json={"description": "Mine.", "baseUpdatedAt": before["updatedAt"]})
    assert res.status_code == 200
    assert res.json()["description"] == "Mine."
    assert res.json()["updatedAt"] != before["updatedAt"]
    assert "baseUpdatedAt" not in res.json()


async def test_an_update_built_on_an_older_version_is_a_409_and_writes_nothing(client: AsyncClient) -> None:
    opened = (await client.get("/api/widgets/1")).json()
    # Another tab saves first.
    theirs = await client.patch("/api/widgets/1", json={"description": "Theirs.", "baseUpdatedAt": opened["updatedAt"]})
    assert theirs.status_code == 200
    # This tab, still on the version it opened.
    mine = await client.patch(
        "/api/widgets/1", json={"description": "Mine.", "name": "Renamed", "baseUpdatedAt": opened["updatedAt"]}
    )
    assert mine.status_code == 409
    assert "changed since you opened it" in mine.json()["detail"]
    after = (await client.get("/api/widgets/1")).json()
    assert after == theirs.json()


async def test_an_update_with_no_version_is_not_checked(client: AsyncClient) -> None:
    """Negative control: without baseUpdatedAt the same stale save goes through."""
    await client.patch("/api/widgets/1", json={"description": "Theirs."})
    res = await client.patch("/api/widgets/1", json={"description": "Mine."})
    assert res.status_code == 200
    assert res.json()["description"] == "Mine."


async def test_every_write_moves_the_version(client: AsyncClient) -> None:
    first = (await client.get("/api/widgets/1")).json()["updatedAt"]
    second = (await client.patch("/api/widgets/1", json={"inStock": False})).json()["updatedAt"]
    third = (await client.patch("/api/widgets/1", json={"inStock": True})).json()["updatedAt"]
    assert len({first, second, third}) == 3
