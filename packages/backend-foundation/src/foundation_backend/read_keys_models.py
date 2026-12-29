"""Read keys' table (foundation_backend.read_keys): the keys another app's
server sends to read this one's API, or call the routes of its scopes, as
a user. Apart from models.py, so it
reaches `SQLModel.metadata` only for an app that uses read keys: importing
read_keys or this module puts it there. Its migration is the reference
copies 0021, 0022 and 0023 in `migrations/`.
"""

from datetime import datetime

from sqlalchemy import Column, DateTime, Text
from sqlmodel import Field, SQLModel

# users, the table its user_id points at.
import foundation_backend.models  # noqa: F401


class ReadKey(SQLModel, table=True):
    """One read key: whose records it reads, what it is for, and only the
    hash of the key itself (scripts.create_read_key prints the key once)."""

    __tablename__ = "read_keys"

    id: int | None = Field(default=None, primary_key=True)
    # The account the key reads as.
    user_id: int = Field(foreign_key="users.id", index=True)
    # What the key is for, unique: the name of the app that reads with it.
    label: str = Field(max_length=100, unique=True)
    # sha256 of the key, never the key itself, so a database dump can't be
    # replayed as a key (security.hash_token).
    key_hash: str = Field(max_length=64, unique=True, index=True)
    created_at: datetime = Field(sa_column=Column(DateTime(timezone=True), nullable=False))
    # The last request the key was accepted on, to the minute; None until
    # its first.
    last_used_at: datetime | None = Field(default=None, sa_column=Column(DateTime(timezone=True), nullable=True))
    # When the key was revoked (scripts.revoke_read_key), or None while it
    # is in use. A revoked key is refused as an unknown one is.
    revoked_at: datetime | None = Field(default=None, sa_column=Column(DateTime(timezone=True), nullable=True))
    # The paths the key may read, and those under them, as a JSON array of
    # strings in text (`["/api/media/shows"]`); None: every path its user
    # can (read_keys.only_paths_of). `[]` for a key made for scopes, whose
    # `scopes` decides.
    only_paths: str | None = Field(default=None, sa_column=Column(Text, nullable=True))
    # The scopes the key was made for, by the names the app registers
    # (read_keys.register_scopes), as a JSON array of strings in text: it
    # opens their routes, writes included, and nothing else. None: a key
    # that only reads.
    scopes: str | None = Field(default=None, sa_column=Column(Text, nullable=True))
