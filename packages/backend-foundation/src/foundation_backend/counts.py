"""A count of the related records as a column (cell pattern 20): how many
rows of another table point at this one, as one correlated scalar subquery
that a list loads with every row and sorts on.

    OPEN_TASK_COUNT = related_count(Task, Task.project_id, Project.id, col(Task.done).is_(False))
    inspect(Project).add_property("open_task_count", column_property(OPEN_TASK_COUNT))
    ...
    stmt = stmt.order_by(*count_order(OPEN_TASK_COUNT, Project.name, Project.id, descending=True))

The condition (`*where`) is the one the list the count links to applies,
so the number and the list agree. Give the foreign key column an index in
the migration: every row's count reads it.
"""

from typing import Any

from sqlalchemy import ColumnElement, ScalarSelect, func, select

__all__ = ["count_order", "related_count"]


def related_count(
    child: Any,
    link_column: Any,
    parent_key: Any,
    *where: Any,
    joins: tuple[tuple[Any, Any], ...] = (),
) -> ScalarSelect[int]:
    """The number of `child` rows whose `link_column` is the outer row's
    `parent_key` and that meet every `where` condition.

    `child` is the counted table (a model or a link table); `joins` are
    `(table, on)` pairs to reach a condition on another table (a link
    table's other side). Correlated to the outer query on everything but
    `child` and the joined tables, so it works as a `column_property`, a
    field in a `select`, a filter and a sort expression alike.
    """
    stmt = select(func.count()).select_from(child)
    for table, on in joins:
        stmt = stmt.join(table, on)
    return stmt.where(link_column == parent_key, *where).correlate_except(child, *(table for table, _ in joins)).scalar_subquery()


def count_order(count: Any, *tiebreak: Any, descending: bool = False) -> list[ColumnElement[Any]]:
    """`order_by` terms for a count column: the count as a number, then the
    `tiebreak` columns (the name, then the id) always ascending, so rows with
    the same count keep their places from one page to the next."""
    first = count.desc() if descending else count.asc()
    return [first, *(column.asc() for column in tiebreak)]
