"""
Weather endpoints.
"""
from __future__ import annotations

from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required

from backend.utils.weather_utils import get_weather

weather_bp = Blueprint("weather", __name__)


@weather_bp.get("/<string:city>")
@jwt_required()
def fetch_weather(city: str):
    """
    Fetch weather details for a city with caching and graceful fallback.
    """
    payload, status = get_weather(city)
    return jsonify(payload), status


