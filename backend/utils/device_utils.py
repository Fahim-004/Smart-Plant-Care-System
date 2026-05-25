"""
Helpers for device security and status tracking.
"""
from __future__ import annotations

import hashlib
import hmac
from datetime import datetime, timedelta
from typing import Optional
from uuid import uuid4

from flask import current_app

from backend import db
from backend.models import Device


def generate_device_token() -> str:
    """Create a new device token (UUID4 string)."""
    return str(uuid4())


def hash_device_token(token: str) -> str:
    """
    Produce a deterministic hash of the device token.

    Uses SHA-256 combined with an optional application pepper for resilience.
    """
    pepper = current_app.config.get("DEVICE_TOKEN_PEPPER", "")
    material = f"{token}{pepper}"
    return hashlib.sha256(material.encode("utf-8")).hexdigest()


def verify_device_token(token: str, stored_hash: str) -> bool:
    """
    Verify that the provided token matches the stored hash.

    A constant-time comparison mitigates timing attacks.
    """
    if not token or not stored_hash:
        return False
    candidate = hash_device_token(token)
    return hmac.compare_digest(candidate, stored_hash)


def update_device_last_seen(device: Device, timestamp: Optional[datetime] = None) -> None:
    """Update a device's last seen timestamp and mark it online."""
    device.last_seen = timestamp or datetime.utcnow()
    device.status = "online"
    db.session.add(device)


def mark_device_online_offline(device: Device) -> None:
    """
    Derive a device's online/offline status based on last_seen.

    Devices that have not checked in within five minutes are marked offline.
    """
    if not device.last_seen:
        device.status = "offline"
    else:
        offline_threshold = datetime.utcnow() - timedelta(minutes=5)
        device.status = "online" if device.last_seen >= offline_threshold else "offline"


