from django.contrib import admin
from apps.locations.models import Location


@admin.register(Location)
class LocationAdmin(admin.ModelAdmin):
    list_display = ("id", "location_type", "source", "city", "state", "pin", "latitude", "longitude")
    list_filter = ("location_type", "source", "state")
    search_fields = ("city", "state", "pin")
