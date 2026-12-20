"""Business services for Workflow A authentication, OTP throttling, and JWT issuance."""

from datetime import timedelta
import logging
import secrets

from django.conf import settings
from django.core.mail import send_mail
from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import Throttled, ValidationError
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import CustomUser, VerificationOTP

logger = logging.getLogger(__name__)


def generate_otp_code():
    """Return a cryptographically random 6-digit OTP string."""
    return f"{secrets.randbelow(900000) + 100000}"


def issue_otp(purpose: str, target: str, expiry_minutes: int = 5) -> VerificationOTP:
    """Create or refresh an OTP with a 12-hour resend rate limit (max 3 attempts)."""
    now = timezone.now()
    otp_obj = VerificationOTP.objects.filter(purpose=purpose, target=target).first()

    if otp_obj:
        if otp_obj.last_sent_at and (now - otp_obj.last_sent_at) > timedelta(hours=12):
            otp_obj.resend_count = 0
        if otp_obj.resend_count >= 3:
            raise Throttled(detail="OTP resend limit reached. Please try again after 12 hours.")
        otp_obj.otp_code = generate_otp_code()
        otp_obj.expires_at = now + timedelta(minutes=expiry_minutes)
        otp_obj.resend_count += 1
        otp_obj.last_sent_at = now
        otp_obj.is_verified = False
        otp_obj.save()
    else:
        otp_obj = VerificationOTP.objects.create(
            purpose=purpose,
            target=target,
            otp_code=generate_otp_code(),
            expires_at=now + timedelta(minutes=expiry_minutes),
            resend_count=1,
            last_sent_at=now,
            is_verified=False,
        )

    dispatch_otp(target=target, otp_code=otp_obj.otp_code, expiry_minutes=expiry_minutes)
    return otp_obj


def dispatch_otp(target: str, otp_code: str, expiry_minutes: int = 5):
    """Send OTP via official SMTP email (for emails) or log SMS gateway hook (for phones)."""
    if "@" in target:
        send_mail(
            subject="CarLelo Verification Code",
            message=f"Your CarLelo verification OTP is {otp_code}. Valid for {expiry_minutes} minutes.",
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[target],
            fail_silently=False,
        )
    else:
        # SMS provider integration point (Twilio / MSG91)
        logger.info("SMS OTP dispatched to phone ending in %s", target[-4:])


def verify_otp_code(purpose: str, target: str, otp_code: str) -> VerificationOTP:
    """Validate OTP existence, expiration, and exact code match."""
    otp_obj = VerificationOTP.objects.filter(purpose=purpose, target=target).first()
    if not otp_obj:
        raise ValidationError({"otp": "No OTP request found. Please request a new OTP."})
    if otp_obj.is_expired():
        raise ValidationError({"otp": "OTP has expired. Please request a new one."})
    if otp_obj.otp_code != otp_code:
        raise ValidationError({"otp": "Invalid OTP code."})

    otp_obj.is_verified = True
    otp_obj.save(update_fields=["is_verified"])
    return otp_obj


def find_user_by_identifier(identifier: str):
    """Lookup a user uniquely by email (case-insensitive) or 10-digit phone number."""
    cleaned = identifier.strip()
    return CustomUser.objects.filter(Q(email__iexact=cleaned) | Q(phone=cleaned)).first()


def get_tokens_for_user(user: CustomUser) -> dict:
    """Generate SimpleJWT refresh and access token pair."""
    refresh = RefreshToken.for_user(user)
    refresh["role"] = user.role
    return {
        "refresh": str(refresh),
        "access": str(refresh.access_token),
    }
