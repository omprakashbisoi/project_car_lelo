"""Buyer engagement models: Wishlist, Cart, VehicleView tracking, and SellerReview."""

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from apps.vehicles.models import Vehicle
from common.models import TimeStampedModel


class Wishlist(TimeStampedModel):
    buyer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="wishlists")
    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name="wishlisted_by")

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["buyer", "vehicle"], name="unique_buyer_vehicle_wishlist"),
        ]


class CartItem(TimeStampedModel):
    buyer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="cart_items")
    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name="in_carts")

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["buyer", "vehicle"], name="unique_buyer_vehicle_cart"),
        ]


class VehicleView(TimeStampedModel):
    """Tracks unique authenticated buyer views per vehicle for Seller interest rate analytics."""

    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name="views")
    viewer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="viewed_vehicles")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["vehicle", "viewer"], name="unique_vehicle_viewer"),
        ]


class SellerReview(TimeStampedModel):
    """Buyer ratings and reviews for a Seller."""

    reviewer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="given_reviews")
    seller = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="received_reviews")
    vehicle = models.ForeignKey(Vehicle, on_delete=models.SET_NULL, null=True, blank=True, related_name="reviews")
    rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    comment = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["reviewer", "seller"], name="unique_reviewer_seller_review"),
        ]
