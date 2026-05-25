"""
Database models for the Smart Plant Care Dashboard backend.

Models are defined using SQLAlchemy ORM and include helper methods for
serialisation and basic business logic where appropriate.
"""
from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, Optional

from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import Index, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from werkzeug.security import check_password_hash, generate_password_hash

from backend import db


class TimestampMixin:
    """Utility mixin providing created_at timestamps."""

    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)


class User(db.Model, TimestampMixin):
    """Application user."""

    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False, index=True)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)

    gardens = db.relationship("Garden", back_populates="user", cascade="all, delete")
    plants = db.relationship("Plant", back_populates="user", cascade="all, delete")
    devices = db.relationship("Device", back_populates="user")
    alerts = db.relationship("Alert", back_populates="user")

    def set_password(self, password: str) -> None:
        """Hash and store a password for the user."""
        self.password_hash = generate_password_hash(password)

    def check_password(self, password: str) -> bool:
        """Validate the provided password against the stored hash."""
        return check_password_hash(self.password_hash, password)

    def to_dict(self) -> Dict[str, Any]:
        """Serialise the user to a dict (excluding sensitive fields)."""
        return {
            "id": self.id,
            "username": self.username,
            "email": self.email,
            "created_at": self.created_at.isoformat(),
        }


class Garden(db.Model, TimestampMixin):
    """Garden grouping plants for a user."""

    __tablename__ = "gardens"
    __table_args__ = (Index("ix_garden_user_id", "user_id"),)

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)

    user = db.relationship("User", back_populates="gardens")
    plants = db.relationship("Plant", back_populates="garden", cascade="all, delete")

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "name": self.name,
            "user_id": self.user_id,
            "created_at": self.created_at.isoformat(),
        }


class Device(db.Model, TimestampMixin):
    """Registered ESP32 device."""

    __tablename__ = "devices"
    __table_args__ = (
        UniqueConstraint("esp_id", name="uq_devices_esp_id"),
        Index("ix_devices_esp_id", "esp_id"),
    )

    id = db.Column(db.Integer, primary_key=True)
    esp_id = db.Column(db.String(120), nullable=False)
    device_token_hash = db.Column(db.String(128), nullable=True)
    name = db.Column(db.String(120), nullable=True)
    status = db.Column(db.String(20), default="offline", nullable=False)
    last_seen = db.Column(db.DateTime, nullable=True)
    linked = db.Column(db.Boolean, default=False, nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    claimed_at = db.Column(db.DateTime, nullable=True)
    pending_command = db.Column(db.String(64), nullable=True)
    motor_mode = db.Column(db.String(16), default='AUTO', nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    user = db.relationship("User", back_populates="devices")
    telemetry = db.relationship(
        "TelemetryData", back_populates="device", cascade="all, delete-orphan"
    )
    plant = db.relationship("Plant", back_populates="device", uselist=False)
    alerts = db.relationship("Alert", back_populates="device", cascade="all, delete")

    def to_dict(self, include_sensitive: bool = False) -> Dict[str, Any]:
        payload = {
            "id": self.id,
            "esp_id": self.esp_id,
            "name": self.name,
            "status": self.status,
            "last_seen": self.last_seen.isoformat() if self.last_seen else None,
            "linked": self.linked,
            "user_id": self.user_id,
            "claimed_at": self.claimed_at.isoformat() if self.claimed_at else None,
            "motor_mode": self.motor_mode,
            "created_at": self.created_at.isoformat(),
        }
        if include_sensitive:
            payload["device_token_hash"] = self.device_token_hash
        return payload


class Plant(db.Model, TimestampMixin):
    """Plant tracked within a garden."""

    __tablename__ = "plants"
    __table_args__ = (
        Index("ix_plants_user_id", "user_id"),
        Index("ix_plants_device_id", "device_id"),
    )

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    species = db.Column(db.String(120), nullable=True)
    thresholds = db.Column(JSONB, nullable=True)
    garden_id = db.Column(db.Integer, db.ForeignKey("gardens.id"), nullable=False)
    device_id = db.Column(db.Integer, db.ForeignKey("devices.id"), nullable=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)

    garden = db.relationship("Garden", back_populates="plants")
    device = db.relationship("Device", back_populates="plant")
    user = db.relationship("User", back_populates="plants")
    alerts = db.relationship("Alert", back_populates="plant")

    def to_dict(self, include_device: bool = False) -> Dict[str, Any]:
        data = {
            "id": self.id,
            "name": self.name,
            "species": self.species,
            "thresholds": self.thresholds,
            "garden_id": self.garden_id,
            "device_id": self.device_id,
            "user_id": self.user_id,
            "created_at": self.created_at.isoformat(),
        }
        if include_device and self.device:
            data["device"] = self.device.to_dict()
        else:
            data["device"] = None
        return data


class TelemetryData(db.Model):
    """Historical telemetry readings sent by ESP devices."""

    __tablename__ = "telemetry"
    __table_args__ = (
        Index("ix_telemetry_device_timestamp", "device_id", "timestamp"),
    )

    id = db.Column(db.Integer, primary_key=True)
    device_id = db.Column(db.Integer, db.ForeignKey("devices.id"), nullable=False)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    soil_moisture = db.Column(db.Integer, nullable=True)
    temperature = db.Column(db.Float, nullable=True)
    humidity = db.Column(db.Float, nullable=True)
    motor_on = db.Column(db.Boolean, nullable=True)
    light_level = db.Column(db.Float, nullable=True)

    device = db.relationship("Device", back_populates="telemetry")

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "device_id": self.device_id,
            "timestamp": self.timestamp.isoformat(),
            "soil_moisture": self.soil_moisture,
            "temperature": self.temperature,
            "humidity": self.humidity,
            "motor_on": self.motor_on,
            "light_level": self.light_level,
        }


class Alert(db.Model):
    """Server-side alert emitted due to telemetry thresholds."""

    __tablename__ = "alerts"
    __table_args__ = (
        Index("ix_alerts_user_id_active", "user_id", "active"),
        Index("ix_alerts_device_id_active", "device_id", "active"),
    )

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    device_id = db.Column(db.Integer, db.ForeignKey("devices.id"), nullable=False)
    plant_id = db.Column(db.Integer, db.ForeignKey("plants.id"), nullable=True)
    alert_type = db.Column(db.String(120), nullable=False)
    severity = db.Column(db.String(50), nullable=False, default="medium")
    message = db.Column(db.String(255), nullable=False)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    resolved_at = db.Column(db.DateTime, nullable=True)
    active = db.Column(db.Boolean, default=True, nullable=False)
    read = db.Column(db.Boolean, default=False, nullable=False)

    user = db.relationship("User", back_populates="alerts")
    device = db.relationship("Device", back_populates="alerts")
    plant = db.relationship("Plant", back_populates="alerts")

    @classmethod
    def get_active_alert(
        cls, device_id: int, alert_type: str
    ) -> Optional["Alert"]:
        """Fetch the current active alert if one exists."""
        return cls.query.filter_by(
            device_id=device_id, alert_type=alert_type, active=True
        ).first()

    def resolve(self) -> None:
        """Mark the alert as resolved."""
        self.active = False
        self.resolved_at = datetime.utcnow()
        self.read = False  # surface resolved alerts for review

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.id,
            "user_id": self.user_id,
            "device_id": self.device_id,
            "plant_id": self.plant_id,
            "alert_type": self.alert_type,
            "severity": self.severity,
            "message": self.message,
            "timestamp": self.timestamp.isoformat(),
            "resolved_at": self.resolved_at.isoformat()
            if self.resolved_at
            else None,
            "active": self.active,
            "read": self.read,
        }


def latest_telemetry_subquery() -> Any:
    """
    Build a subquery returning the latest telemetry row per device.

    Useful for joins when listing plant/device status.
    """
    subquery = (
        db.session.query(
            TelemetryData.device_id, func.max(TelemetryData.timestamp).label("ts")
        )
        .group_by(TelemetryData.device_id)
        .subquery()
    )
    return subquery


