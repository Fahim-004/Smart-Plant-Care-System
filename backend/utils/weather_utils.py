"""
Weather helper utilities with caching and graceful degradation.
"""
from __future__ import annotations

import time
from datetime import datetime, timedelta
from threading import Lock
from typing import Any, Dict, Tuple

import requests
from flask import current_app

_cache: Dict[str, Tuple[datetime, Dict[str, Any]]] = {}
_cache_lock = Lock()
_cache_ttl = timedelta(minutes=30)


def _normalise_city(city: str) -> str:
    return city.strip().lower()


def _should_use_cache(entry_time: datetime) -> bool:
    return datetime.utcnow() - entry_time < _cache_ttl


def _build_payload(api_json: Dict[str, Any]) -> Dict[str, Any]:
    main = api_json.get("main", {})
    weather_list = api_json.get("weather", [{}])
    conditions = weather_list[0] if weather_list else {}

    return {
        "city": api_json.get("name"),
        "temperature": main.get("temp"),
        "humidity": main.get("humidity"),
        "condition": conditions.get("description"),
        "fetched_at": datetime.utcnow().isoformat(),
        "raw": api_json,
    }


def get_weather(city: str) -> Tuple[Dict[str, Any], int]:
    """
    Fetch weather for a city using OpenWeatherMap with caching.

    Returns a tuple of (payload, status_code). Payload is always JSON serialisable.
    """
    if not city:
        return {"error": "City parameter is required."}, 400

    city_key = _normalise_city(city)

    with _cache_lock:
        cached = _cache.get(city_key)
        if cached and _should_use_cache(cached[0]):
            payload = dict(cached[1])
            payload["cached"] = True
            return payload, 200

    api_key = current_app.config.get("OPENWEATHER_API_KEY")
    if not api_key:
        return {"error": "OpenWeatherMap API key not configured."}, 500

    base_url = "https://api.openweathermap.org/data/2.5/weather"
    params = {"q": city, "appid": api_key, "units": "metric"}

    response_json = None
    status_code = 502
    delay = 0.5

    for attempt in range(3):
        try:
            response = requests.get(base_url, params=params, timeout=5)
            status_code = response.status_code
            if response.ok:
                response_json = response.json()
                break
        except requests.RequestException:
            status_code = 502
        time.sleep(delay)
        delay *= 2

    if response_json:
        payload = _build_payload(response_json)
        with _cache_lock:
            _cache[city_key] = (datetime.utcnow(), payload)
        payload["cached"] = False
        return payload, 200

    with _cache_lock:
        cached = _cache.get(city_key)
        if cached:
            payload = dict(cached[1])
            payload["cached"] = True
            payload[
                "warning"
            ] = f"Could not fetch realtime weather (code: {status_code}) - returning last known data."
            return payload, 200

    return {
        "error": "Failed to fetch weather data and no cached data is available.",
        "status": status_code,
    }, 502


