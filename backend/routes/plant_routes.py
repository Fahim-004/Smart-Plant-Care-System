"""
Plant management endpoints.
"""
from __future__ import annotations

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import joinedload

from backend import db
from backend.models import Garden, Plant, TelemetryData, latest_telemetry_subquery
from backend.models import Device
from backend.routes.device_routes import assign_device as device_assign_view
from backend.routes.device_routes import deallocate_device as device_deallocate_view
from backend.utils.device_utils import mark_device_online_offline
from backend.utils.jwt_utils import get_current_user
from backend.utils.weather_utils import get_weather

plants_bp = Blueprint("plants", __name__)


@plants_bp.get("/assigned")
@jwt_required()
def list_assigned_plants():
    """
    Return all plants belonging to the current user with device & telemetry info.
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    plants = (
        Plant.query.options(joinedload(Plant.device))
        .filter(Plant.user_id == user.id)
        .all()
    )

    latest_sub = latest_telemetry_subquery()
    latest_rows = (
        db.session.query(TelemetryData)
        .join(
            latest_sub,
            (TelemetryData.device_id == latest_sub.c.device_id)
            & (TelemetryData.timestamp == latest_sub.c.ts),
        )
        .all()
    )
    latest_by_device = {row.device_id: row for row in latest_rows}

    response = []
    for plant in plants:
        data = plant.to_dict(include_device=True)
        if plant.device:
            mark_device_online_offline(plant.device)
            latest = latest_by_device.get(plant.device.id)
            data["latest_telemetry"] = latest.to_dict() if latest else None
            data["device"]["status"] = plant.device.status
        else:
            data["latest_telemetry"] = None
        response.append(data)

    weather_payload, weather_status = get_weather("Bangalore")
    weather_data = None
    if weather_status == 200 and "error" not in weather_payload:
        weather_data = {
            "temperature": weather_payload.get("temperature"),
            "humidity": weather_payload.get("humidity"),
            "condition": weather_payload.get("condition"),
            "cached": weather_payload.get("cached", False),
        }

    return jsonify({"plants": response, "weather": weather_data}), 200


@plants_bp.post("/add")
@jwt_required()
def add_plant():
    """
    Create a new plant.

    Request JSON schema::
        { "name": "string", "species": "optional", "garden_id": 1, "thresholds": {...} }
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    payload = request.get_json(silent=True) or {}
    name = (payload.get("name") or "").strip()
    garden_id = payload.get("garden_id")

    if not name:
        return jsonify({"error": "name is required."}), 400

    garden = None
    if garden_id is not None:
        garden = Garden.query.filter_by(id=garden_id, user_id=user.id).first()
        if not garden:
            return jsonify({"error": "Garden not found for user."}), 404

    plant = Plant(
        name=name,
        species=(payload.get("species") or "").strip() or None,
        thresholds=payload.get("thresholds"),
        garden_id=garden.id if garden else None,
        user_id=user.id,
    )
    db.session.add(plant)
    db.session.commit()

    return jsonify({"plant": plant.to_dict()}), 201


@plants_bp.post("/gardens")
@jwt_required()
def create_garden():
    """
    Create a new garden for the current user.
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    payload = request.get_json(silent=True) or {}
    name = (payload.get("name") or "").strip()
    if not name:
        return jsonify({"error": "name is required."}), 400

    garden = Garden(name=name, user_id=user.id)
    db.session.add(garden)
    db.session.commit()
    return jsonify({"garden": garden.to_dict()}), 201


@plants_bp.delete("/<int:plant_id>")
@jwt_required()
def delete_plant(plant_id: int):
    """
    Delete a plant owned by the current user.
    """
    print(f"[DELETE_PLANT] Endpoint HIT for plant_id={plant_id}")

    user = get_current_user()
    if not user:
        print("[DELETE_PLANT] User not found")
        return jsonify({"error": "User not found."}), 404

    try:
        plant = (
            Plant.query.filter_by(id=plant_id, user_id=user.id)
            .with_for_update()
            .first()
        )

        if not plant:
            print("[DELETE_PLANT] Plant NOT FOUND in DB")
            return jsonify({"error": "Plant not found."}), 404

        print(f"[DELETE_PLANT] Found plant id={plant.id}, name={plant.name}")

        device = plant.device
        if device:
            print(f"[DELETE_PLANT] Unlinking device id={device.id}")
            device.linked = False
            plant.device_id = None
            db.session.add_all([device, plant])
            db.session.flush()

        print("[DELETE_PLANT] Deleting plant row")
        db.session.delete(plant)
        db.session.commit()
        print("[DELETE_PLANT] Commit successful")

    except SQLAlchemyError as e:
        db.session.rollback()
        print("[DELETE_PLANT] SQLAlchemyError:", e)
        return jsonify({"error": "Failed to delete plant due to a database error."}), 500

    return jsonify({"message": "Plant deleted."}), 200


@plants_bp.post("/assign-device")
@jwt_required()
def assign_device_to_plant():
    """
    Explicit endpoint to assign an existing device to an existing plant.
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    payload = request.get_json(silent=True) or {}
    esp_id = (payload.get("esp_id") or "").strip()
    plant_id = payload.get("plant_id")

    if not esp_id or plant_id is None:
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

        if device.plant is not None or device.linked:
            return jsonify({"error": "Device is already assigned to a plant."}), 400

        plant = (
            Plant.query.filter_by(id=plant_id, user_id=user.id)
            .with_for_update()
            .first()
        )
        if not plant:
            return jsonify({"error": "Plant not found for user."}), 404

        if plant.device_id is not None:
            return jsonify({"error": "Plant already has a device assigned."}), 400

        device.user_id = user.id
        device.linked = True
        plant.device_id = device.id

        db.session.add_all([device, plant])
        db.session.commit()

    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({"error": "Failed to assign device due to a database error."}), 500

    return jsonify({"plant": plant.to_dict(include_device=True)}), 200


@plants_bp.post("/assign_device")
@jwt_required()
def plant_assign_device():
    return device_assign_view()


@plants_bp.post("/deallocate_device")
@jwt_required()
def plant_deallocate_device():
    return device_deallocate_view()
