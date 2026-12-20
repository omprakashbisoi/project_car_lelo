from rest_framework import serializers
from apps.catalog.models import Brand, CarModel, CarVariant


class BrandSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brand
        fields = ("id", "name", "slug")


class CarModelSerializer(serializers.ModelSerializer):
    brand_name = serializers.CharField(source="brand.name", read_only=True)

    class Meta:
        model = CarModel
        fields = ("id", "brand", "brand_name", "name", "body_type")


class CarVariantSerializer(serializers.ModelSerializer):
    class Meta:
        model = CarVariant
        fields = ("id", "car_model", "name", "fuel_type", "transmission", "base_ex_showroom_price")
