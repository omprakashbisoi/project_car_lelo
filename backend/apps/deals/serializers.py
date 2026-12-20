from rest_framework import serializers
from apps.deals.models import Deal
from apps.locations.serializers import LocationSerializer


class DealCreateSerializer(serializers.Serializer):
    vehicle_id = serializers.IntegerField()
    deal_type = serializers.ChoiceField(choices=Deal.DealType.choices, default=Deal.DealType.INSTANT_BUY)
    offered_price = serializers.DecimalField(max_digits=12, decimal_places=2, required=False)


class DealSerializer(serializers.ModelSerializer):
    vehicle_title = serializers.SerializerMethodField()
    unlocked_seller_details = serializers.SerializerMethodField()

    class Meta:
        model = Deal
        fields = (
            "id",
            "vehicle",
            "vehicle_title",
            "buyer",
            "seller",
            "deal_type",
            "offered_price",
            "status",
            "platform_fee_required",
            "buyer_fee_paid",
            "seller_fee_paid",
            "buyer_fee_amount",
            "seller_fee_amount",
            "seller_contact_unlocked",
            "unlocked_seller_details",
            "completed_at",
            "created_at",
        )
        read_only_fields = fields

    def get_vehicle_title(self, obj):
        return f"{obj.vehicle.brand.name} {obj.vehicle.car_model.name} ({obj.vehicle.manufacturing_year})"

    def get_unlocked_seller_details(self, obj):
        if not obj.seller_contact_unlocked:
            return None
        return {
            "seller_name": f"{obj.seller.first_name} {obj.seller.last_name}".strip() or obj.seller.username,
            "phone": obj.seller.phone,
            "email": obj.seller.email,
            "car_location": LocationSerializer(obj.vehicle.car_location).data if obj.vehicle.car_location else None,
        }
