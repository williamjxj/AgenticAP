"""Helpers for serializing status values returned by SQLAlchemy."""

from typing import Any


def status_value(status: Any) -> str:
    """Return a string status whether the ORM holds an enum or a database string."""
    return str(getattr(status, "value", status))
