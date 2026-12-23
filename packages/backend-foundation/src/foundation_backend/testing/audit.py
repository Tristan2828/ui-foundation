"""The check that an app's write routes log their writes (foundation_backend.audit).

An app's test asserts `unlogged_write_routes(app)` equals the routes it
means to leave out, each with its reason. A new write route then fails
that test until it asks for the log (`get_audit`, or a dependency the app
built with `audit_dependency`) or is named there. It proves the route
asked for the log, not that it wrote a row: the route's own test proves
the row.
"""

from fastapi import FastAPI
from fastapi.dependencies.models import Dependant
from fastapi.routing import APIRoute, iter_route_contexts

from foundation_backend.audit import is_audit_dependency

WRITE_METHODS = ("POST", "PUT", "PATCH", "DELETE")


def _asks_for_audit(dependant: Dependant | None) -> bool:
    if dependant is None:
        return False
    return any(is_audit_dependency(dep.call) or _asks_for_audit(dep) for dep in dependant.dependencies)


def unlogged_write_routes(app: FastAPI) -> list[str]:
    """Every POST, PUT, PATCH and DELETE route of the app's own (the
    package's routes left out) that depends on neither `get_audit` nor
    another dependency `audit_dependency` built, as
    "PATCH /api/widgets/{widget_id}", sorted. A route is read as it is
    served: its full path, and its router's dependencies with its own."""
    found: set[str] = set()
    # Each route as served, through every include_router (prefix and
    # dependencies applied).
    for route in iter_route_contexts(app.routes):
        if not isinstance(route.original_route, APIRoute):
            continue
        if (getattr(route.endpoint, "__module__", "") or "").startswith("foundation_backend"):
            continue
        if _asks_for_audit(route.dependant):
            continue
        found.update(f"{method} {route.path}" for method in route.methods or () if method in WRITE_METHODS)
    return sorted(found)
