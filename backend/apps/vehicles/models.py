"""Vehicle, VehicleImage, and ConditionReport models."""

from io import BytesIO
import os
import uuid
from pathlib import Path

from PIL import Image
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils.text import slugify

from apps.catalog.models import Brand, CarModel, CarVariant
from apps.locations.models import Location
from common.models import TimeStampedModel


def vehicle_image_upload_path(instance, filename):
    brand_slug = slugify(instance.vehicle.brand.name)
    ext = os.path.splitext(filename)[1]
    return f"vehicles/{instance.vehicle.seller_id}/{brand_slug}/{instance.vehicle_id}/{uuid.uuid4()}{ext}"


class Vehicle(TimeStampedModel):
    """Used-car listing with explicit lifecycle states and admin approval gating."""

    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        PENDING_APPROVAL = "PENDING_APPROVAL", "Pending Approval"
        ACTIVE = "ACTIVE", "Active"
        REJECTED = "REJECTED", "Rejected"
        SOLD = "SOLD", "Sold"
        INACTIVE = "INACTIVE", "Inactive"

    class FuelType(models.TextChoices):
        PETROL = "petrol", "Petrol"
        DIESEL = "diesel", "Diesel"
        CNG = "cng", "CNG"
        ELECTRIC = "electric", "Electric"
        HYBRID = "hybrid", "Hybrid"

    class Transmission(models.TextChoices):
        MANUAL = "manual", "Manual"
        AUTOMATIC = "automatic", "Automatic"

    seller = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="vehicles")
    brand = models.ForeignKey(Brand, on_delete=models.PROTECT, related_name="vehicles")
    car_model = models.ForeignKey(CarModel, on_delete=models.PROTECT, related_name="vehicles")
    variant = models.ForeignKey(CarVariant, on_delete=models.SET_NULL, null=True, blank=True, related_name="vehicles")

    manufacturing_year = models.PositiveIntegerField(validators=[MinValueValidator(1995), MaxValueValidator(2030)])
    registration_year = models.PositiveIntegerField(validators=[MinValueValidator(1995), MaxValueValidator(2030)])
    asking_price = models.DecimalField(max_digits=12, decimal_places=2, db_index=True)

    fuel_type = models.CharField(max_length=20, choices=FuelType.choices, db_index=True)
    transmission = models.CharField(max_length=20, choices=Transmission.choices, db_index=True)
    kilometers_driven = models.PositiveIntegerField(default=0)
    ownership_count = models.PositiveIntegerField(default=1, validators=[MinValueValidator(1), MaxValueValidator(10)])

    registration_state = models.CharField(max_length=80, blank=True, default="")
    city = models.CharField(max_length=80, blank=True, default="", db_index=True)
    description = models.TextField(blank=True, default="")

    car_location = models.OneToOneField(
        Location,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="vehicle",
    )

    status = models.CharField(max_length=25, choices=Status.choices, default=Status.DRAFT, db_index=True)
    rejection_reason = models.TextField(blank=True, default="")
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="approved_vehicles",
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    sold_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "brand", "city"]),
            models.Index(fields=["status", "asking_price"]),
            models.Index(fields=["status", "fuel_type", "transmission"]),
        ]

    def clean(self):
        if self.car_model_id and self.brand_id and self.car_model.brand_id != self.brand_id:
            raise ValidationError("Selected car model does not belong to the selected brand.")
        if self.variant_id and self.car_model_id and self.variant.car_model_id != self.car_model_id:
            raise ValidationError("Selected variant does not belong to the selected car model.")

    def __str__(self):
        return f"{self.brand.name} {self.car_model.name} ({self.manufacturing_year}) [{self.status}]"


class VehicleImage(TimeStampedModel):
    """Stores multiple photographs for a vehicle with primary cover designation."""

    class ImageType(models.TextChoices):
        FRONT = "front", "Front"
        BACK = "back", "Back"
        SIDE = "side", "Side"
        INTERIOR = "interior", "Interior"
        ENGINE = "engine", "Engine"
        OTHER = "other", "Other"

    vehicle = models.ForeignKey(Vehicle, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to=vehicle_image_upload_path)
    img_type = models.CharField(max_length=20, choices=ImageType.choices, default=ImageType.FRONT)
    is_primary = models.BooleanField(default=False)

    def save(self, *args, **kwargs):
        if self.image and not self.image.name.lower().endswith(".webp"):
            try:
                img = Image.open(self.image)
                if img.format not in {"JPEG", "PNG", "WEBP"}:
                    raise ValidationError("Unsupported vehicle image format.")
                if img.height > 1400 or img.width > 1400:
                    img.thumbnail((1400, 1400))
                img = img.convert("RGB")
                buf = BytesIO()
                img.save(buf, format="WEBP", optimize=True, quality=82)
                buf.seek(0)
                stem = Path(self.image.name).stem
                self.image.save(f"{stem}.webp", ContentFile(buf.read()), save=False)
                img.close()
            except ValidationError:
                raise
            except Exception:
                pass
        super().save(*args, **kwargs)


class ConditionReport(TimeStampedModel):
    """Mandatory seller condition inspection completed before admin approval."""

    class Grade(models.TextChoices):
        EXCELLENT = "excellent", "Excellent"
        GOOD = "good", "Good"
        FAIR = "fair", "Fair"
        POOR = "poor", "Poor"

    vehicle = models.OneToOneField(Vehicle, on_delete=models.CASCADE, related_name="condition_report")
    engine_condition = models.CharField(max_length=20, choices=Grade.choices, default=Grade.GOOD)
    exterior_condition = models.CharField(max_length=20, choices=Grade.choices, default=Grade.GOOD)
    interior_condition = models.CharField(max_length=20, choices=Grade.choices, default=Grade.GOOD)
    tyre_condition = models.CharField(max_length=20, choices=Grade.choices, default=Grade.GOOD)

    has_accident_history = models.BooleanField(default=False)
    service_history_available = models.BooleanField(default=True)
    rc_verified = models.BooleanField(default=True)
    insurance_valid = models.BooleanField(default=True)
    notes = models.TextField(blank=True, default="")
    overall_score = models.PositiveIntegerField(default=80)

    def compute_score(self) -> int:
        weights = {
            self.Grade.EXCELLENT: 22,
            self.Grade.GOOD: 18,
            self.Grade.FAIR: 12,
            self.Grade.POOR: 6,
        }
        score = (
            weights.get(self.engine_condition, 15)
            + weights.get(self.exterior_condition, 15)
            + weights.get(self.interior_condition, 15)
            + weights.get(self.tyre_condition, 15)
        )
        if not self.has_accident_history:
            score += 4
        if self.service_history_available:
            score += 3
        if self.rc_verified:
            score += 3
        if self.insurance_valid:
            score += 2
        return min(100, max(0, score))

    def save(self, *args, **kwargs):
        self.overall_score = self.compute_score()
        super().save(*args, **kwargs)
