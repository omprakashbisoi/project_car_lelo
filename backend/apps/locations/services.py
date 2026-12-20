"""Geolocation helpers: Haversine distance calculation and Nominatim geocoding."""

import logging
import math
import requests

logger = logging.getLogger(__name__)

NOMINATIM_HEADERS = {"User-Agent": "CarLeloV2/2.0 (support@carlelo.local)"}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Return great-circle distance in kilometers between two lat/lon pairs."""
    radius = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lon / 2) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return round(radius * c, 2)


def forward_geocode(city: str, state: str, pin: str = "") -> tuple[float | None, float | None]:
    """Resolve manual city/state/pin into (latitude, longitude) with safe network fallback."""
    query_parts = [part.strip() for part in (city, state, pin, "India") if part and part.strip()]
    if not query_parts:
        return None, None
    try:
        resp = requests.get(
            "https://nominatim.openstreetmap.org/search",
            headers=NOMINATIM_HEADERS,
            params={"q": ", ".join(query_parts), "format": "json", "limit": 1},
            timeout=3,
        )
        resp.raise_for_status()
        data = resp.json()
        if data:
            return float(data[0]["lat"]), float(data[0]["lon"])
    except Exception as exc:
        logger.debug("Forward geocoding skipped/failed: %s", exc)
    return None, None


def reverse_geocode(latitude: float, longitude: float) -> dict:
    """Resolve GPS (lat, lon) into structured city, state, pin, and display address."""
    try:
        resp = requests.get(
            "https://nominatim.openstreetmap.org/reverse",
            headers=NOMINATIM_HEADERS,
            params={"lat": latitude, "lon": longitude, "format": "json"},
            timeout=3,
        )
        resp.raise_for_status()
        data = resp.json()
        addr = data.get("address", {})
        return {
            "city": addr.get("city") or addr.get("town") or addr.get("village") or addr.get("county") or "",
            "state": addr.get("state") or "",
            "pin": (addr.get("postcode") or "")[:6],
            "address": data.get("display_name", "")[:255],
        }
    except Exception as exc:
        logger.debug("Reverse geocoding skipped/failed: %s", exc)
        return {"city": "", "state": "", "pin": "", "address": ""}
