from rest_framework import serializers
from apps.chat.models import ChatMessage, ChatRoom, Notification


class ChatRoomSerializer(serializers.ModelSerializer):
    vehicle_title = serializers.SerializerMethodField()
    buyer_username = serializers.CharField(source="buyer.username", read_only=True)
    seller_username = serializers.CharField(source="seller.username", read_only=True)

    class Meta:
        model = ChatRoom
        fields = (
            "id",
            "vehicle",
            "vehicle_title",
            "buyer",
            "buyer_username",
            "seller",
            "seller_username",
            "negotiated_price",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "buyer", "seller", "created_at", "updated_at")

    def get_vehicle_title(self, obj):
        return f"{obj.vehicle.brand.name} {obj.vehicle.car_model.name} ({obj.vehicle.manufacturing_year})"


class ChatMessageSerializer(serializers.ModelSerializer):
    sender_username = serializers.CharField(source="sender.username", read_only=True)

    class Meta:
        model = ChatMessage
        fields = ("id", "room", "sender", "sender_username", "body", "is_read", "created_at")
        read_only_fields = ("id", "room", "sender", "sender_username", "is_read", "created_at")


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ("id", "notif_type", "title", "message", "vehicle", "is_read", "created_at")
        read_only_fields = fields
