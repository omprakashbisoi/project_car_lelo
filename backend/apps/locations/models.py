"""Location model supporting both auto-GPS coordinates and manual city/state/pin entry."""

from django.core.validators import RegexValidator
from django.db import models

from common.models import TimeStampedModel


class Location(TimeStampedModel):
    """Stores geographic coordinates and human-readable address details for users and vehicles."""

    class LocationType(models.TextChoices):
        USER = "user", "User"
        CAR = "car", "Car"

    class Source(models.TextChoices):
        GPS = "gps", "Auto GPS"
        MANUAL = "manual", "Manual Entry"

    location_type = models.CharField(max_length=15, choices=LocationType.choices, default=LocationType.USER)
    source = models.CharField(max_length=15, choices=Source.choices, default=Source.MANUAL)

    city = models.CharField(max_length=80, blank=True, default="", db_index=True)
    state = models.CharField(max_length=80, blank=True, default="", db_index=True)
    country = models.CharField(max_length=60, default="India", blank=True)
    pin = models.CharField(
        max_length=6,
        blank=True,
        default="",
        validators=[RegexValidator(r"^\d{6}$", "Enter a valid 6-digit PIN code.")],
    )
    address = models.CharField(max_length=255, blank=True, default="")

    latitude = models.FloatField(null=True, blank=True)
    longitude = models.FloatField(null=True, blank=True)

    class Meta:
        indexes = [
            models.Index(fields=["latitude", "longitude"]),
            models.Index(fields=["state", "city"]),
        ]

    def __str__(self):
        return f"{self.city or 'Unknown'}, {self.state or 'Unknown'}"
