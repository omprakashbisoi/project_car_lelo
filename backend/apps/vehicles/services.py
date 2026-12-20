"""Business services for Approx Fair Price Rating and Nearby Vehicle Discovery."""

from decimal import Decimal
from django.utils import timezone

from apps.locations.services import haversine_km


def calculate_price_rating(vehicle) -> dict:
    """
    Estimate approximate fair market value based on base ex-showroom price,
    vehicle age depreciation, ownership count, and kilometers driven.
    Returns estimated price, percentage delta, and buyer-friendly rating label.
    """
    base_price = Decimal("900000.00")
    if vehicle.variant and vehicle.variant.base_ex_showroom_price:
        base_price = Decimal(vehicle.variant.base_ex_showroom_price)

    current_year = timezone.now().year
    age = max(0, current_year - vehicle.manufacturing_year)

    # Standard depreciation curve: ~12% year 1, ~9% subsequent years, floored at 30%
    depreciation_factor = max(Decimal("0.30"), Decimal("1.00") - (Decimal("0.09") * age))

    # Extra adjustment for heavy mileage (> 60k km) and multi-ownership
    km_penalty = Decimal("0.00")
    if vehicle.kilometers_driven > 100000:
        km_penalty = Decimal("0.12")
    elif vehicle.kilometers_driven > 60000:
        km_penalty = Decimal("0.06")

    owner_penalty = Decimal("0.03") * max(0, vehicle.ownership_count - 1)
    effective_factor = max(Decimal("0.22"), depreciation_factor - km_penalty - owner_penalty)

    estimated_market_price = (base_price * effective_factor).quantize(Decimal("0.01"))
    asking = Decimal(vehicle.asking_price)

    if estimated_market_price <= 0:
        diff_pct = 0.0
    else:
        diff_pct = float(((asking - estimated_market_price) / estimated_market_price) * Decimal("100"))

    if diff_pct <= -8.0:
        label = "GREAT_DEAL"
    elif diff_pct <= 10.0:
        label = "FAIR_PRICE"
    else:
        label = "ABOVE_MARKET"

    return {
        "estimated_market_price": str(estimated_market_price),
        "asking_price": str(asking),
        "difference_percent": round(diff_pct, 1),
        "rating": label,
    }


def sort_vehicles_by_distance(queryset, user_lat: float, user_lon: float, radius_km: float) -> dict:
    """
    Calculate distance for each active vehicle from (user_lat, user_lon).
    If local cars exist within radius_km, return them sorted nearest-first with has_nearby_cars=True.
    Otherwise return has_nearby_cars=False + popup message + all active cars sorted nearest-first.
    """
    nearby = []
    all_with_distance = []

    for vehicle in queryset:
        loc = vehicle.car_location
        if loc and loc.latitude is not None and loc.longitude is not None:
            dist = haversine_km(user_lat, user_lon, loc.latitude, loc.longitude)
        else:
            dist = None

        vehicle.computed_distance_km = dist
        all_with_distance.append(vehicle)
        if dist is not None and dist <= radius_km:
            nearby.append(vehicle)

    # Sort nearest first; vehicles without coordinates go to the end
    def dist_key(v):
        return (0, v.computed_distance_km) if v.computed_distance_km is not None else (1, float("inf"))

    if nearby:
        nearby.sort(key=dist_key)
        return {
            "has_nearby_cars": True,
            "popup_message": None,
            "radius_km": radius_km,
            "vehicles": nearby,
        }

    all_with_distance.sort(key=dist_key)
    return {
        "has_nearby_cars": False,
        "popup_message": "No cars available in your local area. Showing all cars sorted nearest to your location.",
        "radius_km": radius_km,
        "vehicles": all_with_distance,
    }
