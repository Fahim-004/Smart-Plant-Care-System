"""
Claim token generation and verification for device onboarding.

Claim tokens are single-use HMAC-signed tokens that allow ESP32 devices to
register themselves and bind to a user account. The token format is:
base64url(payload).base64url(signature)

Where:
- payload = {"uid": user_id, "ts": timestamp_ms}
- signature = HMAC-SHA256(secret, payload_b64)
"""
from __future__ import annotations

import base64
import hmac
import json
import time
from typing import Dict, Optional, Tuple

from flask import current_app


def _base64url_encode(data: bytes) -> str:
    """Encode bytes to base64url (URL-safe base64 without padding)."""
    return base64.urlsafe_b64encode(data).decode("utf-8").rstrip("=")


def _base64url_decode(data: str) -> bytes:
    """Decode base64url string to bytes."""
    # Add padding if needed
    padding = 4 - len(data) % 4
    if padding != 4:
        data += "=" * padding
    return base64.urlsafe_b64decode(data)


def generate_claim_token(user_id: int, ttl_seconds: Optional[int] = None) -> Tuple[str, int]:
    """
    Generate a claim token for device registration.

    Args:
        user_id: The user ID that will own the device.
        ttl_seconds: Optional TTL override. Defaults to CLAIM_TOKEN_EXPIRY_SECONDS.

    Returns:
        Tuple of (token_string, expires_at_timestamp_ms)

    Raises:
        ValueError: If CLAIM_TOKEN_SECRET is not configured.
    """
    secret = current_app.config.get("CLAIM_TOKEN_SECRET")
    if not secret:
        raise ValueError("CLAIM_TOKEN_SECRET must be configured in environment variables.")

    ttl = ttl_seconds or current_app.config.get("CLAIM_TOKEN_EXPIRY_SECONDS", 600)
    timestamp_ms = int(time.time() * 1000)
    expires_at_ms = timestamp_ms + (ttl * 1000)

    payload = {
        "uid": user_id,
        "ts": timestamp_ms,
    }

    # Encode payload to JSON then base64url
    payload_json = json.dumps(payload, separators=(",", ":"))
    payload_b64 = _base64url_encode(payload_json.encode("utf-8"))

    # Generate HMAC signature
    signature_bytes = hmac.new(
        secret.encode("utf-8"),
        payload_b64.encode("utf-8"),
        "sha256",
    ).digest()
    signature_b64 = _base64url_encode(signature_bytes)

    # Combine: payload.signature
    token = f"{payload_b64}.{signature_b64}"

    return token, expires_at_ms


def verify_claim_token(token: str) -> Optional[Dict[str, int]]:
    """
    Verify a claim token and extract the payload if valid.

    Args:
        token: The claim token string (format: base64url(payload).base64url(signature))

    Returns:
        Dict with "uid" and "ts" if valid, None otherwise.

    Raises:
        ValueError: If CLAIM_TOKEN_SECRET is not configured.
    """
    secret = current_app.config.get("CLAIM_TOKEN_SECRET")
    if not secret:
        raise ValueError("CLAIM_TOKEN_SECRET must be configured in environment variables.")

    if not token or "." not in token:
        return None

    try:
        payload_b64, signature_b64 = token.rsplit(".", 1)

        # Verify signature
        expected_signature_bytes = hmac.new(
            secret.encode("utf-8"),
            payload_b64.encode("utf-8"),
            "sha256",
        ).digest()
        expected_signature_b64 = _base64url_encode(expected_signature_bytes)

        # Constant-time comparison to prevent timing attacks
        if not hmac.compare_digest(signature_b64, expected_signature_b64):
            return None

        # Decode payload
        payload_json_bytes = _base64url_decode(payload_b64)
        payload = json.loads(payload_json_bytes.decode("utf-8"))

        # Validate structure
        if not isinstance(payload, dict) or "uid" not in payload or "ts" not in payload:
            return None

        user_id = payload.get("uid")
        timestamp_ms = payload.get("ts")

        if not isinstance(user_id, int) or not isinstance(timestamp_ms, (int, float)):
            return None

        # Check TTL
        ttl_seconds = current_app.config.get("CLAIM_TOKEN_EXPIRY_SECONDS", 600)
        current_ms = int(time.time() * 1000)
        age_ms = current_ms - int(timestamp_ms)

        if age_ms < 0:
            # Token from the future (clock skew)
            return None

        if age_ms > (ttl_seconds * 1000):
            # Token expired
            return None

        return {"uid": user_id, "ts": int(timestamp_ms)}

    except (ValueError, json.JSONDecodeError, UnicodeDecodeError):
        # Invalid token format or encoding
        return None

