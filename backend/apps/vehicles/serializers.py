"""DRF serializers for Vehicle discovery, Seller CRUD, Condition Check, and Admin moderation."""

from django.db.models import Avg, Count
from rest_framework import serializers

from apps.locations.serializers import LocationInputSerializer, LocationSerializer
from apps.vehicles.models import ConditionReport, Vehicle, VehicleImage
from apps.vehicles.services import calculate_price_rating


class VehicleImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = VehicleImage
        fields = ("id", "image", "img_type", "is_primary", "created_at")
        read_only_fields = ("id", "created_at")


class ConditionReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = ConditionReport
        fields = (
            "engine_condition",
            "exterior_condition",
            "interior_condition",
            "tyre_condition",
            "has_accident_history",
            "service_history_available",
            "rc_verified",
            "insurance_valid",
            "notes",
            "overall_score",
        )
        read_only_fields = ("overall_score",)


class VehicleSummarySerializer(serializers.ModelSerializer):
    """Summary card serializer safe for both Guest and Registered buyers."""

    brand_name = serializers.CharField(source="brand.name", read_only=True)
    model_name = serializers.CharField(source="car_model.name", read_only=True)
    variant_name = serializers.CharField(source="variant.name", read_only=True, default="")
    primary_image = serializers.SerializerMethodField()
    distance_km = serializers.SerializerMethodField()
    price_rating = serializers.SerializerMethodField()

    class Meta:
        model = Vehicle
        fields = (
            "id",
            "brand",
            "brand_name",
            "car_model",
            "model_name",
            "variant",
            "variant_name",
            "manufacturing_year",
            "asking_price",
            "fuel_type",
            "transmission",
            "kilometers_driven",
            "city",
            "registration_state",
            "status",
            "primary_image",
            "distance_km",
            "price_rating",
            "created_at",
        )

    def get_primary_image(self, obj):
        imgs = list(obj.images.all())
        if not imgs:
            return None
        primary = next((i for i in imgs if i.is_primary), imgs[0])
        request = self.context.get("request")
        url = primary.image.url
        return request.build_absolute_uri(url) if request else url

    def get_distance_km(self, obj):
        return getattr(obj, "computed_distance_km", None)

    def get_price_rating(self, obj):
        return calculate_price_rating(obj)


class VehicleDetailSerializer(VehicleSummarySerializer):
    """Full vehicle detail for authenticated users; hides seller phone/address until deal unlock."""

    images = VehicleImageSerializer(many=True, read_only=True)
    condition_report = ConditionReportSerializer(read_only=True)
    location_city_only = serializers.SerializerMethodField()
    seller_info = serializers.SerializerMethodField()

    class Meta(VehicleSummarySerializer.Meta):
        fields = VehicleSummarySerializer.Meta.fields + (
            "registration_year",
            "ownership_count",
            "description",
            "images",
            "condition_report",
            "location_city_only",
            "seller_info",
            "rejection_reason",
        )

    def get_location_city_only(self, obj):
        if not obj.car_location:
            return {"city": obj.city, "state": obj.registration_state}
        return {
            "city": obj.car_location.city or obj.city,
            "state": obj.car_location.state or obj.registration_state,
            "pin": obj.car_location.pin,
        }

    def get_seller_info(self, obj):
        from apps.engagement.models import SellerReview

        agg = SellerReview.objects.filter(seller=obj.seller).aggregate(
            avg_rating=Avg("rating"),
            review_count=Count("id"),
        )
        return {
            "seller_id": obj.seller.id,
            "username": obj.seller.username,
            "first_name": obj.seller.first_name,
            "average_rating": round(agg["avg_rating"], 2) if agg["avg_rating"] else None,
            "review_count": agg["review_count"] or 0,
        }


class SellerVehicleWriteSerializer(serializers.ModelSerializer):
    """Create or update a vehicle listing (cascading brand -> car_model -> variant validation)."""

    location = LocationInputSerializer(required=False, write_only=True)
    use_my_location = serializers.BooleanField(required=False, default=False, write_only=True)

    class Meta:
        model = Vehicle
        fields = (
            "id",
            "brand",
            "car_model",
            "variant",
            "manufacturing_year",
            "registration_year",
            "asking_price",
            "fuel_type",
            "transmission",
            "kilometers_driven",
            "ownership_count",
            "registration_state",
            "city",
            "description",
            "status",
            "location",
            "use_my_location",
        )
        read_only_fields = ("id", "status")

    def validate(self, attrs):
        brand = attrs.get("brand") or getattr(self.instance, "brand", None)
        car_model = attrs.get("car_model") or getattr(self.instance, "car_model", None)
        variant = attrs.get("variant") or getattr(self.instance, "variant", None)

        if brand and car_model and car_model.brand_id != brand.id:
            raise serializers.ValidationError({"car_model": "Model does not belong to the selected brand."})
        if car_model and variant and variant.car_model_id != car_model.id:
            raise serializers.ValidationError({"variant": "Variant does not belong to the selected model."})
        return attrs


class AdminRejectSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=500)


class VehicleLocationSerializer(LocationSerializer):
    pass
