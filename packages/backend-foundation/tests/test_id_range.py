"""foundation_backend.id_range: the range is the column's own, on either database."""

from typing import Any

import pytest
from sqlalchemy import BigInteger, Dialect, Integer, SmallInteger, String
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.types import TypeDecorator, TypeEngine

from foundation_backend.id_range import id_fits

PG = postgresql.asyncpg.dialect()
LITE = sqlite.dialect()  # type: ignore[no-untyped-call]


class Shifted(TypeDecorator[int]):
    impl = Integer
    cache_ok = True


@pytest.mark.parametrize("dialect", [PG, LITE], ids=["postgres", "sqlite"])
@pytest.mark.parametrize(("column", "bits"), [(SmallInteger(), 16), (Integer(), 32), (BigInteger(), 64)])
def test_the_range_is_the_columns(dialect: Dialect, column: TypeEngine[Any], bits: int) -> None:
    top = 2 ** (bits - 1)
    assert id_fits(column, top - 1, dialect) and id_fits(column, -top, dialect)
    assert not id_fits(column, top, dialect) and not id_fits(column, -top - 1, dialect)


def test_a_variant_counts_on_its_own_database() -> None:
    column = BigInteger().with_variant(Integer(), "sqlite")
    assert id_fits(column, 2**31, PG)
    assert not id_fits(column, 2**31, LITE)


def test_any_other_type_is_left_to_the_database() -> None:
    assert id_fits(String(), 2**70, PG)
    assert id_fits(Shifted(), 2**40, PG)
    assert id_fits(Integer(), "abc", PG)
