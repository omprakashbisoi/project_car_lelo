from django.contrib import admin
from .models import Location


@admin.register(Location)
class LocationAdmin(admin.ModelAdmin):
    list_display = ('id', 'location_type', 'city', 'state', 'pin', 'latitude', 'longitude', 'created_at')
    search_fields = ('city', 'state', 'pin', 'address')
    list_filter = ('location_type', 'state')
