from rest_framework import serializers

from apps.engagement.models import CartItem, SellerReview, Wishlist
from apps.vehicles.models import Vehicle
from apps.vehicles.serializers import VehicleSummarySerializer


class WishlistSerializer(serializers.ModelSerializer):
    vehicle_detail = VehicleSummarySerializer(source="vehicle", read_only=True)

    class Meta:
        model = Wishlist
        fields = ("id", "vehicle", "vehicle_detail", "created_at")
        read_only_fields = ("id", "created_at")

    def validate_vehicle(self, vehicle):
        if vehicle.status != Vehicle.Status.ACTIVE:
            raise serializers.ValidationError("Only active listings can be wishlisted.")
        return vehicle


class CartItemSerializer(serializers.ModelSerializer):
    vehicle_detail = VehicleSummarySerializer(source="vehicle", read_only=True)

    class Meta:
        model = CartItem
        fields = ("id", "vehicle", "vehicle_detail", "created_at")
        read_only_fields = ("id", "created_at")

    def validate_vehicle(self, vehicle):
        request = self.context.get("request")
        if vehicle.status != Vehicle.Status.ACTIVE:
            raise serializers.ValidationError("Only active vehicles can be added to cart.")
        if request and vehicle.seller == request.user:
            raise serializers.ValidationError("You cannot add your own car to cart.")
        return vehicle


class SellerReviewSerializer(serializers.ModelSerializer):
    reviewer_username = serializers.CharField(source="reviewer.username", read_only=True)

    class Meta:
        model = SellerReview
        fields = ("id", "reviewer_username", "seller", "vehicle", "rating", "comment", "created_at")
        read_only_fields = ("id", "reviewer_username", "seller", "created_at")
