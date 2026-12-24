"""Async engine + session dependency. No repository layer on purpose —
routers call the session directly.
"""

from collections.abc import AsyncGenerator

from sqlmodel.ext.asyncio.session import AsyncSession
from sqlalchemy.ext.asyncio import create_async_engine

from foundation_backend.config import DATABASE_URL, database_connect_args

# pool_pre_ping tests a pooled connection before it is handed out and replaces
# a dead one, so a database restart doesn't fail the next request.
engine = create_async_engine(
    DATABASE_URL, echo=False, connect_args=database_connect_args(), pool_pre_ping=True
)


async def get_session() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSession(engine) as session:
        yield session
