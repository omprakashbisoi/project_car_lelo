from django.contrib import admin
from apps.catalog.models import Brand, CarModel, CarVariant

admin.site.register(Brand)
admin.site.register(CarModel)
admin.site.register(CarVariant)
