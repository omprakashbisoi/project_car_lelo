"""Account models: CustomUser, dual Email/Phone OTP verification, and registration flow."""

from io import BytesIO
import os
import uuid
from pathlib import Path

from PIL import Image
from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.validators import RegexValidator
from django.db import models
from django.utils import timezone

from common.models import TimeStampedModel


def profile_image_upload_path(instance, filename):
    """Store user avatars under profile/<username>/<uuid>.<ext>."""
    username = instance.username or "user"
    ext = os.path.splitext(filename)[1]
    return f"profile/{username}/{uuid.uuid4()}{ext}"


phone_validator = RegexValidator(
    regex=r"^\d{10}$",
    message="Phone number must be exactly 10 digits.",
)


class CustomUser(AbstractUser):
    """
    Central user entity supporting Buyer, Seller, and manually-assigned Admin roles.
    Both email and phone are unique and required for every registered user.
    """

    class Role(models.TextChoices):
        BUYER = "buyer", "Buyer"
        SELLER = "seller", "Seller"
        ADMIN = "admin", "Admin"

    email = models.EmailField(unique=True, db_index=True)
    phone = models.CharField(
        max_length=10,
        unique=True,
        db_index=True,
        validators=[phone_validator],
    )
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.BUYER, db_index=True)
    is_email_verified = models.BooleanField(default=False)
    is_phone_verified = models.BooleanField(default=False)

    first_name = models.CharField(max_length=40)
    last_name = models.CharField(max_length=40, blank=True, default="")
    age = models.PositiveIntegerField(null=True, blank=True)
    bio = models.TextField(blank=True, default="")
    profile_image = models.ImageField(upload_to=profile_image_upload_path, blank=True, null=True)

    location = models.OneToOneField(
        "locations.Location",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="user_owner",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    REQUIRED_FIELDS = ["email", "phone"]

    def save(self, *args, **kwargs):
        # Automatically optimize and convert non-webp profile photos to WEBP
        if self.profile_image and not self.profile_image.name.lower().endswith(".webp"):
            try:
                img = Image.open(self.profile_image)
                if img.format not in {"JPEG", "PNG", "WEBP"}:
                    raise ValidationError("Unsupported profile image format.")
                if img.height > 1200 or img.width > 1200:
                    img.thumbnail((1200, 1200))
                img = img.convert("RGB")
                buffer = BytesIO()
                img.save(buffer, format="WEBP", optimize=True, quality=80)
                buffer.seek(0)
                stem = Path(self.profile_image.name).stem
                self.profile_image.save(f"{stem}.webp", ContentFile(buffer.read()), save=False)
                img.close()
            except ValidationError:
                raise
            except Exception:
                # Preserve original upload if Pillow cannot re-encode
                pass
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.username} ({self.role})"


class VerificationOTP(TimeStampedModel):
    """Stores time-bound OTPs for Email verification, Phone verification, and Password Reset."""

    class Purpose(models.TextChoices):
        REGISTER_EMAIL = "register_email", "Register Email"
        REGISTER_PHONE = "register_phone", "Register Phone"
        PASSWORD_RESET = "password_reset", "Password Reset"

    purpose = models.CharField(max_length=30, choices=Purpose.choices, db_index=True)
    target = models.CharField(max_length=255, db_index=True)
    otp_code = models.CharField(max_length=6)
    expires_at = models.DateTimeField()
    resend_count = models.PositiveIntegerField(default=1)
    last_sent_at = models.DateTimeField(default=timezone.now)
    is_verified = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["purpose", "target"], name="unique_otp_purpose_target"),
        ]

    def is_expired(self):
        return timezone.now() > self.expires_at


class RegistrationFlow(TimeStampedModel):
    """
    Tracks multi-step signup across desktop & mobile clients without browser session cookies.
    Enforces that both email and phone are provided and verified regardless of which came first.
    """

    class Channel(models.TextChoices):
        EMAIL = "email", "Email"
        PHONE = "phone", "Phone"

    flow_token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False, db_index=True)
    role = models.CharField(max_length=20, default=CustomUser.Role.BUYER)
    primary_channel = models.CharField(max_length=10, choices=Channel.choices)

    email = models.EmailField(null=True, blank=True)
    phone = models.CharField(max_length=10, null=True, blank=True, validators=[phone_validator])
    email_verified = models.BooleanField(default=False)
    phone_verified = models.BooleanField(default=False)
    is_completed = models.BooleanField(default=False)

    def secondary_channel(self):
        return self.Channel.PHONE if self.primary_channel == self.Channel.EMAIL else self.Channel.EMAIL

    def is_ready_to_complete(self):
        return bool(self.email and self.phone and self.email_verified and self.phone_verified and not self.is_completed)
