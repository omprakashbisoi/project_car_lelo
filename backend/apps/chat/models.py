"""Chat models: ChatRoom, ChatMessage (with ML moderation flag), and Notification."""

from django.conf import settings
from django.db import models

from apps.vehicles.models import Vehicle
from common.models import TimeStampedModel


class ChatRoom(TimeStampedModel):
    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name="chat_rooms")
    buyer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="buyer_chat_rooms")
    seller = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="seller_chat_rooms")
    negotiated_price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)

    class Meta:
        ordering = ["-updated_at"]
        constraints = [
            models.UniqueConstraint(fields=["vehicle", "buyer"], name="unique_chat_room_vehicle_buyer"),
        ]

    def __str__(self):
        return f"Room #{self.id} ({self.buyer.username} <-> {self.seller.username} on {self.vehicle_id})"


class ChatMessage(TimeStampedModel):
    room = models.ForeignKey(ChatRoom, on_delete=models.CASCADE, related_name="messages")
    sender = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="sent_messages")
    body = models.TextField()
    is_blocked = models.BooleanField(default=False, db_index=True)
    block_reason = models.CharField(max_length=255, blank=True, default="")
    is_read = models.BooleanField(default=False)

    class Meta:
        ordering = ["created_at"]


class Notification(TimeStampedModel):
    class Type(models.TextChoices):
        NEW_MESSAGE = "new_message", "New Chat Message"
        DEAL_REQUEST = "deal_request", "Deal Request"
        DEAL_UNLOCKED = "deal_unlocked", "Deal & Seller Contact Unlocked"
        LISTING_APPROVED = "listing_approved", "Listing Approved"
        LISTING_REJECTED = "listing_rejected", "Listing Rejected"

    recipient = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="triggered_notifications",
    )
    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, null=True, blank=True)
    notif_type = models.CharField(max_length=30, choices=Type.choices)
    title = models.CharField(max_length=120)
    message = models.TextField()
    is_read = models.BooleanField(default=False, db_index=True)

    class Meta:
        ordering = ["-created_at"]
