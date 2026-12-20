"""FilterSet for dynamic cascading buyer car search and discovery."""

import django_filters
from apps.vehicles.models import Vehicle


class VehicleFilter(django_filters.FilterSet):
    min_price = django_filters.NumberFilter(field_name="asking_price", lookup_expr="gte")
    max_price = django_filters.NumberFilter(field_name="asking_price", lookup_expr="lte")
    min_year = django_filters.NumberFilter(field_name="manufacturing_year", lookup_expr="gte")
    max_year = django_filters.NumberFilter(field_name="manufacturing_year", lookup_expr="lte")
    max_km = django_filters.NumberFilter(field_name="kilometers_driven", lookup_expr="lte")
    city = django_filters.CharFilter(field_name="city", lookup_expr="icontains")
    state = django_filters.CharFilter(field_name="registration_state", lookup_expr="icontains")

    class Meta:
        model = Vehicle
        fields = [
            "brand",
            "car_model",
            "variant",
            "fuel_type",
            "transmission",
            "city",
            "state",
        ]
