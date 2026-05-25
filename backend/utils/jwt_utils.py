"""
JWT helper utilities and decorators.
"""
from __future__ import annotations

from functools import wraps
from typing import Callable, Optional

from flask import current_app, jsonify, request
from flask_jwt_extended import get_jwt_identity

from backend.models import User


def get_current_user() -> Optional[User]:
    """Retrieve the current user from the JWT identity."""
    identity = get_jwt_identity()
    if identity is None:
        return None
    return User.query.get(identity)


def admin_secret_required(fn: Callable) -> Callable:
    """
    Blueprint decorator enforcing the admin secret header.

    This deliberately lives outside the admin blueprint to keep the check
    reusable. Admin routes should annotate with this decorator.
    """

    @wraps(fn)
    def wrapper(*args, **kwargs):
        secret = request.headers.get("x-admin-secret")
        expected = current_app.config.get("ADMIN_SECRET")
        if not expected:
            return jsonify({"error": "Admin secret not configured."}), 500
        if not secret or secret != expected:
            return jsonify({"error": "Admin access denied."}), 403
        return fn(*args, **kwargs)

    return wrapper


