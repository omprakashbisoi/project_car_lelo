"""Deal models supporting Instant Buy, Negotiated Purchase, Platform Fee Hook, and Location Unlock."""

from decimal import Decimal
from django.conf import settings
from django.db import models

from apps.vehicles.models import Vehicle
from common.models import TimeStampedModel


class Deal(TimeStampedModel):
    class DealType(models.TextChoices):
        INSTANT_BUY = "INSTANT_BUY", "Instant Buy"
        NEGOTIATED = "NEGOTIATED", "Negotiated"

    class Status(models.TextChoices):
        REQUESTED = "REQUESTED", "Requested"
        PLATFORM_FEE_PENDING = "PLATFORM_FEE_PENDING", "Platform Fee Pending"
        UNLOCKED = "UNLOCKED", "Seller Location & Contact Unlocked"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"

    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name="deals")
    buyer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="buyer_deals")
    seller = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="seller_deals")

    deal_type = models.CharField(max_length=20, choices=DealType.choices, default=DealType.INSTANT_BUY)
    offered_price = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.REQUESTED, db_index=True)

    # Future payment gateway / platform fee fields
    platform_fee_required = models.BooleanField(default=False)
    buyer_fee_paid = models.BooleanField(default=False)
    seller_fee_paid = models.BooleanField(default=False)
    buyer_fee_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    seller_fee_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))

    seller_contact_unlocked = models.BooleanField(default=False)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Deal #{self.id} ({self.deal_type} | {self.status})"
