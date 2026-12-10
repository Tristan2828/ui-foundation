"""scripts/set_password.py: the fix for the seeded account's published password."""

from collections.abc import Iterator
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine
from sqlmodel import SQLModel, select
from sqlmodel.ext.asyncio.session import AsyncSession

from foundation_backend.models import PendingLogin, Session, User
from foundation_backend.schemas import PASSWORD_MAX_LENGTH
from foundation_backend.scripts import set_password
from foundation_backend.security import verify_password

LATER = datetime.now(timezone.utc) + timedelta(days=1)


@pytest.fixture
def engine(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> Iterator[AsyncEngine]:
    # A file: the script disposes of its engine, which an in-memory one wouldn't survive.
    made = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'users.db'}")
    monkeypatch.setattr(set_password, "engine", made)
    yield made


async def test_it_ends_sessions_and_sign_ins_waiting_for_a_code(engine: AsyncEngine) -> None:
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
    async with AsyncSession(engine) as db:
        db.add(User(id=5, email="dev@example.com", name="Dev", password_hash="old"))
        await db.flush()
        db.add(Session(user_id=5, token_hash="s" * 64, expires_at=LATER))
        db.add(PendingLogin(user_id=5, token_hash="p" * 64, expires_at=LATER))
        await db.commit()

    assert await set_password.set_password("Dev@Example.com", "a-new-secret-123")

    async with AsyncSession(engine) as db:
        assert (await db.exec(select(Session))).all() == []
        assert (await db.exec(select(PendingLogin))).all() == []
        user = await db.get(User, 5)
        assert user is not None and verify_password("a-new-secret-123", user.password_hash)


@pytest.mark.parametrize("password", ["short", "x" * (PASSWORD_MAX_LENGTH + 1)])
def test_a_password_out_of_bounds_is_refused(
    password: str, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr("sys.argv", ["set_password", "dev@example.com"])
    monkeypatch.setattr(set_password, "read_password", lambda _prompt: password)
    assert set_password.main() == 1
    assert "characters" in capsys.readouterr().err
