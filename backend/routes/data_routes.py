"""
Telemetry data ingestion and retrieval endpoints.
"""
from __future__ import annotations

from datetime import datetime
from typing import Dict, Optional, Tuple

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required
from sqlalchemy.exc import SQLAlchemyError

from backend import db
from backend.models import Alert, Device, Plant, TelemetryData
from backend.utils.device_utils import (
    mark_device_online_offline,
    update_device_last_seen,
    verify_device_token,
)
from backend.utils.jwt_utils import get_current_user
from backend.ml.predict import predict as ml_predict

data_bp = Blueprint("data", __name__)
alerts_bp = Blueprint("alerts", __name__)

DEFAULT_THRESHOLDS = {
    "soil_moisture": {"min": 30},
    "temperature": {"min": 5, "max": 35},
    "humidity": {"min": 25, "max": 80},
}


def _normalize_thresholds(plant: Optional[Plant]) -> Dict[str, Dict[str, float]]:
    thresholds = dict(DEFAULT_THRESHOLDS)
    if plant and plant.thresholds:
        for metric, config in plant.thresholds.items():
            if isinstance(config, dict):
                merged = thresholds.get(metric, {}).copy()
                merged.update({k: v for k, v in config.items() if isinstance(v, (int, float))})
                thresholds[metric] = merged
    return thresholds


def _evaluate_metric(
    metric: str,
    value: Optional[float],
    thresholds: Dict[str, Dict[str, float]],
) -> Tuple[bool, Optional[str], str]:
    """Return (is_alert, message, severity)."""
    if value is None:
        return False, None, "low"
    config = thresholds.get(metric, {})
    if "min" in config and value < config["min"]:
        severity = "high" if metric == "soil_moisture" else "medium"
        return True, f"{metric.replace('_', ' ').title()} below minimum threshold.", severity
    if "max" in config and value > config["max"]:
        severity = "high" if metric == "temperature" else "medium"
        return True, f"{metric.replace('_', ' ').title()} above maximum threshold.", severity
    return False, None, "low"


def _handle_alert(
    device: Device,
    metric: str,
    triggered: bool,
    message: Optional[str],
    severity: str,
    plant: Optional[Plant],
) -> None:
    alert_type = f"{metric}_threshold"
    existing = Alert.get_active_alert(device.id, alert_type)
    owner_id = device.user_id or (plant.user_id if plant else None)
    if triggered:
        if owner_id is None:
            return
        if existing:
            return
        alert = Alert(
            user_id=owner_id,
            device_id=device.id,
            plant_id=plant.id if plant else None,
            alert_type=alert_type,
            severity=severity,
            message=message or "Threshold breach detected.",
        )
        db.session.add(alert)
    else:
        if existing:
            existing.resolve()
            db.session.add(existing)


def _evaluate_alerts(device: Device, telemetry: TelemetryData) -> None:
    plant = device.plant
    thresholds = _normalize_thresholds(plant)
    metrics = {
        "soil_moisture": telemetry.soil_moisture,
        "temperature": telemetry.temperature,
        "humidity": telemetry.humidity,
    }
    for metric, value in metrics.items():
        triggered, message, severity = _evaluate_metric(metric, value, thresholds)
        _handle_alert(device, metric, triggered, message, severity, plant)


@data_bp.post("/update")
def ingest_telemetry():
    print("DB URL:", db.engine.url)
    print(" TELEMETRY HIT:", request.get_json())

    """
    Endpoint for devices to submit telemetry.

    Requires the x-device-token header and JSON payload with `esp_id` plus
    telemetry values. The device token is verified using a secure hash compare.
    """
    token = request.headers.get("x-device-token")
    payload = request.get_json(silent=True) or {}
    esp_id = (payload.get("esp_id") or "").strip()

    if not token or not esp_id:
        return jsonify({"error": "esp_id and x-device-token are required."}), 400

    device = Device.query.filter_by(esp_id=esp_id).first()
    if not device or not device.device_token_hash:
        return jsonify({"error": "Device not registered or token unavailable."}), 404

    if not verify_device_token(token, device.device_token_hash):
        return jsonify({"error": "Invalid device token."}), 401

    telemetry = TelemetryData(
        device_id=device.id,
        soil_moisture=payload.get("soil_moisture"),
        temperature=payload.get("temperature"),
        humidity=payload.get("humidity"),
        motor_on=payload.get("motor_on"),
        timestamp=datetime.utcnow(),
    )

    try:
        db.session.add(telemetry)
        update_device_last_seen(device)
        _evaluate_alerts(device, telemetry)
        db.session.commit()
    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({"error": "Failed to record telemetry due to a database error."}), 500

    # Return commands for the device to execute
    # TODO: Implement command queue logic here
    # For now, return empty commands array
    commands = []

    return jsonify({"message": "Telemetry recorded.", "commands": commands}), 200


@data_bp.get("/<string:esp_id>")
@jwt_required()
def get_device_telemetry(esp_id: str):
    """
    Return telemetry history for a device owned by the current user.
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    device = Device.query.filter_by(esp_id=esp_id).first()
    if not device or device.user_id != user.id:
        return jsonify({"error": "Device not found for user."}), 404

    limit = request.args.get("limit", default=50, type=int)
    limit = min(max(limit, 1), 500)

    readings = (
        TelemetryData.query.filter_by(device_id=device.id)
        .order_by(TelemetryData.timestamp.desc())
        .limit(limit)
        .all()
    )

    latest = readings[0] if readings else None
    mark_device_online_offline(device)

    return (
        jsonify(
            {
                "device": device.to_dict(),
                "latest": latest.to_dict() if latest else None,
                "readings": [reading.to_dict() for reading in readings],
            }
        ),
        200,
    )


@data_bp.get("/<string:esp_id>/latest")
@jwt_required()
def get_latest_telemetry(esp_id: str):
    """
    Return only the most recent telemetry reading for a device.
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    device = Device.query.filter_by(esp_id=esp_id).first()
    if not device or device.user_id != user.id:
        return jsonify({"error": "Device not found for user."}), 404

    latest = (
        TelemetryData.query.filter_by(device_id=device.id)
        .order_by(TelemetryData.timestamp.desc())
        .first()
    )
    mark_device_online_offline(device)

    return (
        jsonify(
            {
                "device": device.to_dict(),
                "latest": latest.to_dict() if latest else None,
            }
        ),
        200,
    )


@alerts_bp.get("/")
@jwt_required()
def list_alerts():
    """
    List alerts for the current user. Supports ?all=true to include history.
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    include_all = request.args.get("all", "false").lower() == "true"

    query = Alert.query.filter_by(user_id=user.id)
    if not include_all:
        query = query.filter_by(active=True)

    alerts = query.order_by(Alert.active.desc(), Alert.timestamp.desc()).all()
    return jsonify({"alerts": [alert.to_dict() for alert in alerts]}), 200


@alerts_bp.post("/mark")
@jwt_required()
def mark_alerts():
    """
    Mark alerts as read/unread.

    Request JSON schema::
        { "alert_ids": [1, 2, 3], "read": true }
    """
    user = get_current_user()
    if not user:
        return jsonify({"error": "User not found."}), 404

    payload = request.get_json(silent=True) or {}
    alert_ids = payload.get("alert_ids") or []
    read = payload.get("read", True)

    if not isinstance(alert_ids, list) or not alert_ids:
        return jsonify({"error": "alert_ids must be a non-empty list."}), 400

    updated = (
        Alert.query.filter(Alert.id.in_(alert_ids), Alert.user_id == user.id)
        .update({"read": bool(read)}, synchronize_session=False)
    )
    db.session.commit()

    return jsonify({"updated": updated}), 200


@data_bp.post("/predict")
@jwt_required()
def predict_care_requirements():
    """
    Predict plant care requirements using the trained ML model.

    Request JSON schema::
        {
          "plant_name": "Aloe Vera",
          "temperature": 24.5,
          "soil_moisture": 30,
          "humidity": 55
        }

    Response JSON schema::
        {
          "predictions": {
            "Watering Needs": "Regular",
            "Soil Type": "Rich loam with compost",
            "Soil Moisture Requirement": "Keep moist",
            "Humidity Requirement": "High"
          }
        }
    """
    payload = request.get_json(silent=True) or {}
    required = ["plant_name", "temperature", "soil_moisture", "humidity"]
    missing = [k for k in required if k not in payload]
    if missing:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400

    try:
        preds = ml_predict(
            plant_name=payload.get("plant_name"),
            temperature=payload.get("temperature"),
            soil_moisture=payload.get("soil_moisture"),
            humidity=payload.get("humidity"),
        )
    except ValueError as ve:
        return jsonify({"error": str(ve)}), 400
    except FileNotFoundError as fe:
        return jsonify({"error": str(fe)}), 500
    except Exception:
        return jsonify({"error": "Failed to generate predictions."}), 500

    return jsonify({"predictions": preds}), 200


