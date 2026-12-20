from django.contrib import admin
from apps.vehicles.models import ConditionReport, Vehicle, VehicleImage

admin.site.register(Vehicle)
admin.site.register(VehicleImage)
admin.site.register(ConditionReport)
