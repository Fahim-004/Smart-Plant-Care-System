"""
Device management endpoints including registration and assignment.
"""
from __future__ import annotations

from datetime import datetime

from flask import Blueprint, current_app, jsonify, request
from flask_jwt_extended import jwt_required
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import joinedload

from backend import db
from backend.models import Device, Plant, TelemetryData
from backend.utils.claim_token import generate_claim_token, verify_claim_token
from backend.utils.device_utils import (
    generate_device_token,
    hash_device_token,
    mark_device_online_offline,
    update_device_last_seen,
    verify_device_token,
)
from backend.utils.jwt_utils import get_current_user

devices_bp = Blueprint("devices", __name__)

# Limiter will be initialized in app factory and passed via app context
limiter = None

# In-memory pending commands keyed by esp_id (single-command buffer per device)
pending_commands = {}


def init_limiter(app_limiter):
    """Initialize limiter from app factory."""
    global limiter
    limiter = app_limiter


@devices_bp.post("/generate_claim_token")
@jwt_required()
def generate_claim_token_endpoint():
    """
    Generate a claim token for device registration.

    Requires JWT authentication. Rate limited to 5 requests per minute per user.
    Returns a claim token that can be used by ESP32 devices to register themselves.

    Response JSON schema::
        {
            "claim_token": "string",
            "expires_at": "ISO8601 timestamp"
        }
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    try:
        token, expires_at_ms = generate_claim_token(user.id)
        expires_at = datetime.utcfromtimestamp(expires_at_ms / 1000.0)

        return jsonify(
            {
                "claim_token": token,
                "expires_at": expires_at.isoformat(),
            }
        ), 200
    except ValueError as e:
        return jsonify({"error": str(e)}), 500


@devices_bp.post("/register")
def register_device():
    """
    Register an ESP device using a claim token or open registration (dev mode).

    Request JSON schema::
        {
            "esp_id": "string",
            "claim_token": "string"  # optional if DEV_ALLOW_OPEN_REGISTER=true
        }

    If claim_token is provided:
        - Verifies the claim token
        - Binds device to the user from the token
        - Sets claimed_at timestamp
        - Returns device_token

    If DEV_ALLOW_OPEN_REGISTER is True and no claim_token:
        - Creates unclaimed device (user_id=null)
        - Returns device_token

    Returns::
        {
            "device_token": "string",
            "status": "unassigned" | "registered"
        }
    """
    payload = request.get_json(silent=True) or {}
    esp_id = (payload.get("esp_id") or "").strip()
    claim_token = payload.get("claim_token", "").strip()

    if not esp_id:
        return jsonify({"error": "esp_id is required."}), 400

    # Check if device already exists
    existing_device = Device.query.filter_by(esp_id=esp_id).first()

    # Handle claim token registration
    if claim_token:
        token_data = verify_claim_token(claim_token)
        if not token_data:
            return jsonify({"error": "Invalid or expired claim token."}), 401

        user_id = token_data["uid"]

        # Check if device is already owned by another user
        if existing_device and existing_device.user_id and existing_device.user_id != user_id:
            return jsonify({"error": "Device already owned by another user."}), 403

        # Generate device token
        device_token = generate_device_token()
        device_token_hash = hash_device_token(device_token)

        if existing_device:
            # Update existing device
            existing_device.device_token_hash = device_token_hash
            existing_device.user_id = user_id
            existing_device.claimed_at = datetime.utcnow()
            existing_device.linked = False
            update_device_last_seen(existing_device)
            db.session.add(existing_device)
            db.session.commit()

            return jsonify(
                {
                    "device_token": device_token,
                    "status": "unassigned" if not existing_device.plant else "registered",
                }
            ), 200

        # Create new device
        device = Device(
            esp_id=esp_id,
            device_token_hash=device_token_hash,
            user_id=user_id,
            claimed_at=datetime.utcnow(),
            linked=False,
            status="offline",
        )
        db.session.add(device)
        db.session.commit()

        return jsonify({"device_token": device_token, "status": "unassigned"}), 201

    # Open registration (dev mode only)
    allow_open = current_app.config.get("DEV_ALLOW_OPEN_REGISTER", False)
    if not allow_open:
        return jsonify({"error": "claim_token is required for device registration."}), 400

    # Generate device token for open registration
    device_token = generate_device_token()
    device_token_hash = hash_device_token(device_token)

    if existing_device:
        existing_device.device_token_hash = device_token_hash
        update_device_last_seen(existing_device)
        db.session.add(existing_device)
        db.session.commit()
        return jsonify({"device_token": device_token, "status": "unassigned"}), 200

    device = Device(
        esp_id=esp_id,
        device_token_hash=device_token_hash,
        user_id=None,
        linked=False,
        status="offline",
    )
    db.session.add(device)
    db.session.commit()

    return jsonify({"device_token": device_token, "status": "unassigned"}), 201


@devices_bp.get("/unassigned")
@jwt_required()
def list_unassigned_devices():
    """
    List unassigned devices for the current user and global unassigned devices.
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    owned_unassigned = (
        Device.query.options(joinedload(Device.plant))
        .filter(Device.user_id == user.id, Device.plant == None)
        .all()
    )
    global_unassigned = Device.query.filter(Device.user_id.is_(None)).all()

    devices = owned_unassigned + [
        d for d in global_unassigned if d not in owned_unassigned
    ]
    for device in devices:
        mark_device_online_offline(device)

    return jsonify({"devices": [device.to_dict() for device in devices]}), 200


@devices_bp.get("/my")
@jwt_required()
def list_user_devices():
    """
    Return all devices belonging to the authenticated user.

    Response includes device details and assigned plant (if any).
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    devices = (
        Device.query.options(joinedload(Device.plant))
        .filter(Device.user_id == user.id)
        .all()
    )
    for device in devices:
        mark_device_online_offline(device)

    payload = []
    for device in devices:
        data = device.to_dict()
        data["plant"] = device.plant.to_dict() if device.plant else None
        payload.append(data)

    return jsonify({"devices": payload}), 200


@devices_bp.post("/assign")
@jwt_required()
def assign_device():
    """
    Assign a device to a plant owned by the current user.

    Request JSON schema::
        { "esp_id": "string", "plant_id": 123 }
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    payload = request.get_json(silent=True) or {}
    esp_id = (payload.get("esp_id") or "").strip()
    plant_id = payload.get("plant_id")

    if not esp_id or not plant_id:
        return jsonify({"error": "esp_id and plant_id are required."}), 400

    try:
        device = (
            Device.query.filter_by(esp_id=esp_id)
            .with_for_update()
            .first()
        )
        if not device:
            return jsonify({"error": "Device not found."}), 404

        if device.user_id and device.user_id != user.id:
            return jsonify({"error": "Device already owned by another user."}), 403

        if device.linked or device.plant is not None:
            return jsonify({"error": "Device is already assigned to a plant."}), 400

        plant = (
            Plant.query.filter_by(id=plant_id, user_id=user.id)
            .with_for_update()
            .first()
        )
        if not plant:
            return jsonify({"error": "Plant not found for user."}), 404

        device.user_id = user.id
        device.linked = True
        plant.device_id = device.id
        if plant.user_id != user.id:
            plant.user_id = user.id

        db.session.add_all([device, plant])
        db.session.commit()
    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({"error": "Failed to assign device due to a database error."}), 500

    return jsonify({"plant": plant.to_dict(include_device=True)}), 200


@devices_bp.post("/deallocate")
@jwt_required()
def deallocate_device():
    """
    Detach a device from its currently linked plant.

    Request JSON schema::
        { "esp_id": "string" }
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    payload = request.get_json(silent=True) or {}
    esp_id = (payload.get("esp_id") or "").strip()

    if not esp_id:
        return jsonify({"error": "esp_id is required."}), 400

    try:
        device = (
            Device.query.filter_by(esp_id=esp_id, user_id=user.id)
            .with_for_update()
            .first()
        )
        if not device:
            return jsonify({"error": "Device not found for user."}), 404

        plant = (
            Plant.query.filter_by(device_id=device.id, user_id=user.id)
            .with_for_update()
            .first()
        )
        if not plant:
            return jsonify({"error": "No plant linked to device."}), 404

        plant.device_id = None
        device.linked = False

        db.session.add_all([device, plant])
        db.session.commit()
    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({"error": "Failed to deallocate device due to a database error."}), 500

    return jsonify({"message": "Device deallocated successfully."}), 200


@devices_bp.post("/<string:esp_id>/command")
@jwt_required()
def queue_device_command(esp_id: str):
    """
    Queue a command for a device owned by the current user.

    Request JSON schema::
        { "command": "WATER_ON" | "WATER_OFF" }

    Response JSON schema::
        { "message": "queued", "command": "..." }
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    payload = request.get_json(silent=True) or {}
    command = payload.get("command")

    if command not in ["WATER_ON", "WATER_OFF"]:
        return jsonify({"error": "command must be 'WATER_ON' or 'WATER_OFF'."}), 400

    device = Device.query.filter_by(esp_id=esp_id, user_id=user.id).first()
    if not device:
        return jsonify({"error": "Device not found for user."}), 404

    # Store command in in-memory buffer (overwrite any existing)
    pending_commands[esp_id] = command

    return jsonify({"message": "queued", "command": command}), 200


@devices_bp.post("/<string:esp_id>/mode")
@jwt_required()
def set_device_mode(esp_id: str):
    """
    Set the motor mode for a device owned by the current user.

    Request JSON schema::
        { "mode": "AUTO" | "MANUAL" }

    Response JSON schema::
        { "mode": "..." }
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    payload = request.get_json(silent=True) or {}
    mode = payload.get("mode")

    if mode not in ["AUTO", "MANUAL"]:
        return jsonify({"error": "mode must be 'AUTO' or 'MANUAL'."}), 400

    device = Device.query.filter_by(esp_id=esp_id, user_id=user.id).first()
    if not device:
        return jsonify({"error": "Device not found for user."}), 404

    device.motor_mode = mode
    db.session.add(device)
    db.session.commit()

    return jsonify({"mode": mode}), 200


@devices_bp.get("/<string:esp_id>/action")
def get_device_action(esp_id: str):
    """
    Poll for commands from the backend (device endpoint).

    Requires x-device-token header for authentication.
    Returns a command for the device to execute, or "NONE" if no action needed.

    Response JSON schema::
        { "command": "WATER_ON" | "WATER_OFF" | "NONE", "mode": "AUTO" | "MANUAL" }
    """
    token = request.headers.get("x-device-token")
    if not token:
        return jsonify({"error": "x-device-token header is required."}), 401

    device = (
        Device.query.filter_by(esp_id=esp_id)
        .with_for_update()
        .first()
    )
    if not device or not device.device_token_hash:
        return jsonify({"error": "Device not found or not registered."}), 404

    if not verify_device_token(token, device.device_token_hash):
        return jsonify({"error": "Invalid device token."}), 401

    update_device_last_seen(device)

    # One-time delivery from in-memory pending commands
    if esp_id in pending_commands:
        command = pending_commands.pop(esp_id)
        return jsonify({"mode": device.motor_mode, "command": command}), 200

    return jsonify({"mode": device.motor_mode, "command": None}), 200


@devices_bp.delete("/<string:esp_id>")
@jwt_required()
def unlink_device(esp_id: str):
    """
    Unlink a device from the current user (revoke ownership).

    This removes the device from the user's account but does not delete
    telemetry data. The device can be re-registered by another user.

    Request JSON schema::
        { "confirm": true }  # optional, recommended for safety
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    payload = request.get_json(silent=True) or {}
    confirm = payload.get("confirm", False)

    try:
        device = (
            Device.query.filter_by(esp_id=esp_id, user_id=user.id)
            .with_for_update()
            .first()
        )
        if not device:
            return jsonify({"error": "Device not found for user."}), 404

        # If device is linked to a plant, require confirmation
        if device.linked and not confirm:
            return (
                jsonify(
                    {
                        "error": "Confirmation required to unlink device that is assigned to a plant.",
                        "hint": 'Send {"confirm": true} to proceed.',
                    }
                ),
                400,
            )

        # Unlink from plant if assigned
        if device.plant:
            device.plant.device_id = None
            db.session.add(device.plant)

        # Revoke device token and unlink from user
        device.device_token_hash = None
        device.user_id = None
        device.linked = False
        device.claimed_at = None

        db.session.add(device)
        db.session.commit()
    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({"error": "Failed to unlink device due to a database error."}), 500

    return jsonify({"message": "Device unlinked successfully."}), 200


