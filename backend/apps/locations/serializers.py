"""Serializers for Auto-GPS and Manual location capture."""

from rest_framework import serializers

from apps.locations.models import Location
from apps.locations.services import forward_geocode, reverse_geocode


class LocationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Location
        fields = (
            "id",
            "location_type",
            "source",
            "city",
            "state",
            "country",
            "pin",
            "address",
            "latitude",
            "longitude",
        )
        read_only_fields = ("id", "location_type")


class LocationInputSerializer(serializers.Serializer):
    """
    Accepts either:
    - mode='auto' with latitude & longitude (GPS permission granted)
    - mode='manual' with city & state (and optional pin/address/lat/lon)
    """

    mode = serializers.ChoiceField(choices=["auto", "manual"], default="manual")
    latitude = serializers.FloatField(required=False, allow_null=True)
    longitude = serializers.FloatField(required=False, allow_null=True)
    city = serializers.CharField(max_length=80, required=False, allow_blank=True, default="")
    state = serializers.CharField(max_length=80, required=False, allow_blank=True, default="")
    pin = serializers.RegexField(regex=r"^\d{6}$", required=False, allow_blank=True, default="")
    address = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")

    def validate(self, attrs):
        mode = attrs["mode"]
        if mode == "auto":
            if attrs.get("latitude") is None or attrs.get("longitude") is None:
                raise serializers.ValidationError("Latitude and longitude are required for auto GPS mode.")
        else:
            if not attrs.get("city") and not attrs.get("pin"):
                raise serializers.ValidationError("Provide at least city or 6-digit PIN for manual location.")
        return attrs

    def resolve_fields(self, skip_external_geocode: bool = False) -> dict:
        data = self.validated_data
        lat = data.get("latitude")
        lon = data.get("longitude")
        city = data.get("city", "").strip()
        state = data.get("state", "").strip()
        pin = data.get("pin", "").strip()
        address = data.get("address", "").strip()

        if data["mode"] == "auto":
            if not skip_external_geocode and (not city or not state):
                geo = reverse_geocode(lat, lon)
                city = city or geo["city"]
                state = state or geo["state"]
                pin = pin or geo["pin"]
                address = address or geo["address"]
            source = Location.Source.GPS
        else:
            if not skip_external_geocode and (lat is None or lon is None):
                f_lat, f_lon = forward_geocode(city, state, pin)
                if f_lat is not None and f_lon is not None:
                    lat, lon = f_lat, f_lon
            source = Location.Source.MANUAL

        return {
            "source": source,
            "city": city,
            "state": state,
            "pin": pin,
            "address": address,
            "latitude": lat,
            "longitude": lon,
        }
