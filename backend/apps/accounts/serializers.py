"""DRF serializers for Workflow A authentication, profile, and role switching."""

import re
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from apps.accounts.models import CustomUser, RegistrationFlow
from apps.accounts.services import find_user_by_identifier


PUBLIC_ROLES = (CustomUser.Role.BUYER, CustomUser.Role.SELLER)


def normalize_phone(value: str) -> str:
    digits = re.sub(r"\D", "", value or "")
    if len(digits) != 10:
        raise serializers.ValidationError("Phone number must be exactly 10 digits.")
    return digits


class UserSerializer(serializers.ModelSerializer):
    """Public/authenticated representation of CustomUser (never leaks password)."""

    location_summary = serializers.SerializerMethodField()

    class Meta:
        model = CustomUser
        fields = (
            "id",
            "username",
            "email",
            "phone",
            "role",
            "is_email_verified",
            "is_phone_verified",
            "first_name",
            "last_name",
            "age",
            "bio",
            "profile_image",
            "location",
            "location_summary",
            "created_at",
        )
        read_only_fields = (
            "id",
            "email",
            "phone",
            "role",
            "is_email_verified",
            "is_phone_verified",
            "created_at",
        )

    def get_location_summary(self, obj):
        if not obj.location:
            return None
        return {
            "id": obj.location.id,
            "city": obj.location.city,
            "state": obj.location.state,
            "pin": obj.location.pin,
            "latitude": obj.location.latitude,
            "longitude": obj.location.longitude,
        }


class RegisterStartSerializer(serializers.Serializer):
    """Step 1: Start signup via Email OR Phone; strictly blocks 'admin' role."""

    channel = serializers.ChoiceField(choices=RegistrationFlow.Channel.choices)
    value = serializers.CharField(max_length=255)
    role = serializers.ChoiceField(
        choices=[(r, r.title()) for r in PUBLIC_ROLES],
        default=CustomUser.Role.BUYER,
    )

    def validate(self, attrs):
        channel = attrs["channel"]
        value = attrs["value"].strip()
        if channel == RegistrationFlow.Channel.EMAIL:
            value = value.lower()
            serializers.EmailField().run_validation(value)
            if CustomUser.objects.filter(email__iexact=value).exists():
                raise serializers.ValidationError({"value": "Email is already registered."})
        else:
            value = normalize_phone(value)
            if CustomUser.objects.filter(phone=value).exists():
                raise serializers.ValidationError({"value": "Phone number is already registered."})
        attrs["value"] = value
        return attrs


class VerifyFlowOTPSerializer(serializers.Serializer):
    flow_token = serializers.UUIDField()
    otp = serializers.RegexField(regex=r"^\d{6}$", error_messages={"invalid": "OTP must be 6 digits."})


class AddSecondaryChannelSerializer(serializers.Serializer):
    """Step 3: Collect the missing required identifier (Phone if Email first, or Email if Phone first)."""

    flow_token = serializers.UUIDField()
    value = serializers.CharField(max_length=255)


class CompleteRegistrationSerializer(serializers.Serializer):
    """Step 5: Complete user account creation after both Email & Phone are verified."""

    flow_token = serializers.UUIDField()
    username = serializers.CharField(max_length=150)
    first_name = serializers.CharField(max_length=40)
    last_name = serializers.CharField(max_length=40, required=False, allow_blank=True, default="")
    age = serializers.IntegerField(min_value=18, max_value=120)
    password = serializers.CharField(write_only=True)
    confirm_password = serializers.CharField(write_only=True)

    def validate_username(self, value):
        cleaned = value.strip()
        if CustomUser.objects.filter(username__iexact=cleaned).exists():
            raise serializers.ValidationError("Username is already taken.")
        return cleaned

    def validate(self, attrs):
        if attrs["password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        validate_password(attrs["password"])
        return attrs


class LoginSerializer(serializers.Serializer):
    """Flexible login accepting unique Email OR Phone Number + password."""

    identifier = serializers.CharField(max_length=255)
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        user = find_user_by_identifier(attrs["identifier"])
        if not user or not user.check_password(attrs["password"]):
            raise serializers.ValidationError({"detail": "Invalid email/phone or password."})
        if not user.is_active:
            raise serializers.ValidationError({"detail": "This account is deactivated."})
        attrs["user"] = user
        return attrs


class PasswordResetRequestSerializer(serializers.Serializer):
    identifier = serializers.CharField(max_length=255)


class PasswordResetVerifySerializer(serializers.Serializer):
    identifier = serializers.CharField(max_length=255)
    otp = serializers.RegexField(regex=r"^\d{6}$")


class PasswordResetConfirmSerializer(serializers.Serializer):
    identifier = serializers.CharField(max_length=255)
    new_password = serializers.CharField(write_only=True)
    confirm_password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        validate_password(attrs["new_password"])
        return attrs


class RoleSwitchSerializer(serializers.Serializer):
    """Allows buyer <-> seller switching in Profile; blocks 'admin' role."""

    role = serializers.CharField(max_length=20)

    def validate_role(self, value):
        if value not in PUBLIC_ROLES:
            raise serializers.ValidationError("Role can only be switched between 'buyer' and 'seller'.")
        return value
