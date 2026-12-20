"""Master cascading catalog models: Brand -> CarModel -> CarVariant."""

from django.db import models
from django.utils.text import slugify

from common.models import TimeStampedModel


class Brand(TimeStampedModel):
    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=90, unique=True, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        ordering = ["name"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class CarModel(TimeStampedModel):
    brand = models.ForeignKey(Brand, on_delete=models.CASCADE, related_name="models")
    name = models.CharField(max_length=100)
    body_type = models.CharField(max_length=50, default="Hatchback")
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(fields=["brand", "name"], name="unique_brand_model"),
        ]

    def __str__(self):
        return f"{self.brand.name} {self.name}"


class CarVariant(TimeStampedModel):
    class FuelType(models.TextChoices):
        PETROL = "petrol", "Petrol"
        DIESEL = "diesel", "Diesel"
        CNG = "cng", "CNG"
        ELECTRIC = "electric", "Electric"
        HYBRID = "hybrid", "Hybrid"

    class Transmission(models.TextChoices):
        MANUAL = "manual", "Manual"
        AUTOMATIC = "automatic", "Automatic"

    car_model = models.ForeignKey(CarModel, on_delete=models.CASCADE, related_name="variants")
    name = models.CharField(max_length=100)
    fuel_type = models.CharField(max_length=20, choices=FuelType.choices, default=FuelType.PETROL)
    transmission = models.CharField(max_length=20, choices=Transmission.choices, default=Transmission.MANUAL)
    base_ex_showroom_price = models.DecimalField(max_digits=12, decimal_places=2, default=800000)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["car_model", "name", "fuel_type", "transmission"],
                name="unique_model_variant_spec",
            ),
        ]

    def __str__(self):
        return f"{self.car_model} {self.name} ({self.fuel_type}/{self.transmission})"
