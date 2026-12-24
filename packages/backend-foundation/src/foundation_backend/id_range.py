"""Whether an integer column can hold a value, from the column's own type.

An id in an address or a request body can be any number. Postgres's driver
refuses one past the column's range before the query runs ("value out of
int32 range"), which is a 500 where a missing record is a 404. So an id is
checked against its column first: one that can't be stored names no record.
SQLite's columns hold 64 bits whatever their type, so they are held to the
type's range here too, and a test there answers as Postgres does.
"""

from typing import Any

from sqlalchemy import BigInteger, Dialect, Integer, SmallInteger
from sqlalchemy.types import TypeEngine


def id_fits(column_type: TypeEngine[Any], value: object, dialect: Dialect) -> bool:
    """False for an int past the range of an integer `column_type` (as
    `dialect` has it, so a `with_variant` counts). True for any other type,
    which this can't judge."""
    if not isinstance(value, int):
        return True
    stored = column_type.dialect_impl(dialect)
    # BigInteger and SmallInteger are both Integers to SQLAlchemy.
    if isinstance(stored, BigInteger):
        bits = 64
    elif isinstance(stored, SmallInteger):
        bits = 16
    elif isinstance(stored, Integer):
        bits = 32
    else:
        return True
    top = 1 << (bits - 1)
    return -top <= value < top
