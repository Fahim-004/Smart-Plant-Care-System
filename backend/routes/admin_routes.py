"""
Admin endpoints protected by the shared secret header.
"""
from __future__ import annotations

from flask import Blueprint, jsonify, request

from backend.models import Device, User
from backend.utils.jwt_utils import admin_secret_required

admin_bp = Blueprint("admin", __name__)


@admin_bp.before_request
@admin_secret_required
def _protect_admin_routes():
    """Ensure every request to this blueprint supplies the admin secret."""
    # The decorator performs the validation. Returning None allows request flow.
    return None


@admin_bp.get("/devices")
def list_devices():
    """
    Enumerate all registered devices across users (read-only).
    """
    devices = Device.query.order_by(Device.created_at.desc()).all()
    return jsonify({"devices": [device.to_dict(include_sensitive=False) for device in devices]}), 200


@admin_bp.get("/users")
def list_users():
    """
    Enumerate all users (read-only).
    """
    users = User.query.order_by(User.created_at.desc()).all()
    return jsonify({"users": [user.to_dict() for user in users]}), 200


# The following destructive admin endpoint is intentionally scaffolded but
# disabled. Enabling it requires explicit confirmation from maintainers.
# @admin_bp.post("/purge_old_telemetry")
# def purge_old_telemetry():
#     """
#     Purge telemetry older than `days` days.
#
#     SECURITY NOTE: Disabled by default. Obtain explicit approval before
#     uncommenting this route. When enabling, ensure requests include
#     { "days": 90 } or similar payload to avoid accidental data loss.
#     """
#     confirm = request.get_json(silent=True) or {}
#     if not confirm.get("confirm"):
#         return {"error": "Confirmation required."}, 400
#     days = int(confirm.get("days", 90))
#     cutoff = datetime.utcnow() - timedelta(days=days)
#     deleted = TelemetryData.query.filter(TelemetryData.timestamp < cutoff).delete()
#     db.session.commit()
#     return {"deleted": deleted}, 200


