"""REST API views for Workflow A Authentication, Profile, and Role Switching."""

from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import CustomUser, RegistrationFlow, VerificationOTP
from apps.accounts.serializers import (
    AddSecondaryChannelSerializer,
    CompleteRegistrationSerializer,
    LoginSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    PasswordResetVerifySerializer,
    RegisterStartSerializer,
    RoleSwitchSerializer,
    UserSerializer,
    VerifyFlowOTPSerializer,
    normalize_phone,
)
from apps.accounts.services import (
    find_user_by_identifier,
    get_tokens_for_user,
    issue_otp,
    verify_otp_code,
)


def _attach_dev_otp_info(payload: dict, channel: str, otp_obj: VerificationOTP) -> dict:
    """Include local dev OTP fallback fields only when DEBUG=True and real delivery did not complete."""
    if not settings.DEBUG:
        return payload
    if channel == RegistrationFlow.Channel.PHONE:
        payload["dev_sms_otp"] = otp_obj.otp_code
    elif channel == RegistrationFlow.Channel.EMAIL and not getattr(otp_obj, "delivery_succeeded", True):
        payload["dev_email_otp"] = otp_obj.otp_code
        payload["email_warning"] = (
            "SMTP provider rejected email delivery (e.g., Gmail daily limit exceeded). Using Dev OTP fallback."
        )
    return payload


class RegisterStartAPIView(APIView):
    """Start registration with either Email or Phone (OTP sent to primary channel)."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterStartSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        channel = serializer.validated_data["channel"]
        value = serializer.validated_data["value"]
        role = serializer.validated_data["role"]

        purpose = (
            VerificationOTP.Purpose.REGISTER_EMAIL
            if channel == RegistrationFlow.Channel.EMAIL
            else VerificationOTP.Purpose.REGISTER_PHONE
        )
        otp_obj = issue_otp(purpose=purpose, target=value)

        flow = RegistrationFlow.objects.create(
            role=role,
            primary_channel=channel,
            email=value if channel == RegistrationFlow.Channel.EMAIL else None,
            phone=value if channel == RegistrationFlow.Channel.PHONE else None,
        )

        payload = _attach_dev_otp_info(
            {
                "flow_token": str(flow.flow_token),
                "primary_channel": channel,
                "next_step": "verify_primary_otp",
                "detail": f"OTP sent to your {channel}.",
            },
            channel,
            otp_obj,
        )
        return Response(payload, status=status.HTTP_200_OK)


class RegisterVerifyPrimaryAPIView(APIView):
    """Verify primary OTP and prompt for the missing secondary channel (Phone or Email)."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = VerifyFlowOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        flow = get_object_or_404(RegistrationFlow, flow_token=serializer.validated_data["flow_token"], is_completed=False)
        if flow.primary_channel == RegistrationFlow.Channel.EMAIL:
            verify_otp_code(VerificationOTP.Purpose.REGISTER_EMAIL, flow.email, serializer.validated_data["otp"])
            flow.email_verified = True
            flow.save(update_fields=["email_verified"])
        else:
            verify_otp_code(VerificationOTP.Purpose.REGISTER_PHONE, flow.phone, serializer.validated_data["otp"])
            flow.phone_verified = True
            flow.save(update_fields=["phone_verified"])

        return Response(
            {
                "flow_token": str(flow.flow_token),
                "primary_verified": True,
                "next_required_channel": flow.secondary_channel(),
                "detail": f"Primary {flow.primary_channel} verified. Now provide your {flow.secondary_channel()}.",
            },
            status=status.HTTP_200_OK,
        )


class RegisterAddSecondaryAPIView(APIView):
    """Collect and send OTP to the required secondary identifier (Email or Phone)."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = AddSecondaryChannelSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        flow = get_object_or_404(RegistrationFlow, flow_token=serializer.validated_data["flow_token"], is_completed=False)
        secondary = flow.secondary_channel()
        raw_val = serializer.validated_data["value"].strip()

        if secondary == RegistrationFlow.Channel.EMAIL:
            if not flow.phone_verified:
                return Response({"detail": "Verify your phone OTP first."}, status=status.HTTP_400_BAD_REQUEST)
            email = raw_val.lower()
            if CustomUser.objects.filter(email__iexact=email).exists():
                return Response({"value": "Email is already registered."}, status=status.HTTP_400_BAD_REQUEST)
            flow.email = email
            flow.email_verified = False
            flow.save(update_fields=["email", "email_verified"])
            otp_obj = issue_otp(VerificationOTP.Purpose.REGISTER_EMAIL, email)
        else:
            if not flow.email_verified:
                return Response({"detail": "Verify your email OTP first."}, status=status.HTTP_400_BAD_REQUEST)
            phone = normalize_phone(raw_val)
            if CustomUser.objects.filter(phone=phone).exists():
                return Response({"value": "Phone number is already registered."}, status=status.HTTP_400_BAD_REQUEST)
            flow.phone = phone
            flow.phone_verified = False
            flow.save(update_fields=["phone", "phone_verified"])
            otp_obj = issue_otp(VerificationOTP.Purpose.REGISTER_PHONE, phone)

        payload = _attach_dev_otp_info(
            {
                "flow_token": str(flow.flow_token),
                "secondary_channel": secondary,
                "next_step": "verify_secondary_otp",
                "detail": f"OTP sent to your {secondary}.",
            },
            secondary,
            otp_obj,
        )
        return Response(payload, status=status.HTTP_200_OK)


class RegisterVerifySecondaryAPIView(APIView):
    """Verify secondary OTP so both email and phone are confirmed before account creation."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = VerifyFlowOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        flow = get_object_or_404(RegistrationFlow, flow_token=serializer.validated_data["flow_token"], is_completed=False)
        secondary = flow.secondary_channel()

        if secondary == RegistrationFlow.Channel.EMAIL:
            if not flow.email:
                return Response({"detail": "Provide your email first."}, status=status.HTTP_400_BAD_REQUEST)
            verify_otp_code(VerificationOTP.Purpose.REGISTER_EMAIL, flow.email, serializer.validated_data["otp"])
            flow.email_verified = True
            flow.save(update_fields=["email_verified"])
        else:
            if not flow.phone:
                return Response({"detail": "Provide your phone number first."}, status=status.HTTP_400_BAD_REQUEST)
            verify_otp_code(VerificationOTP.Purpose.REGISTER_PHONE, flow.phone, serializer.validated_data["otp"])
            flow.phone_verified = True
            flow.save(update_fields=["phone_verified"])

        return Response(
            {
                "flow_token": str(flow.flow_token),
                "ready_to_complete": flow.is_ready_to_complete(),
                "detail": "Both email and phone verified. Complete your profile details.",
            },
            status=status.HTTP_200_OK,
        )


class RegisterCompleteAPIView(APIView):
    """Finalize account creation once both Email and Phone are verified, returning JWT tokens."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = CompleteRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        flow = get_object_or_404(RegistrationFlow, flow_token=serializer.validated_data["flow_token"])
        if not flow.is_ready_to_complete():
            return Response(
                {"detail": "Both email and phone must be provided and verified before completing registration."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            user = CustomUser.objects.create_user(
                username=serializer.validated_data["username"],
                email=flow.email,
                phone=flow.phone,
                password=serializer.validated_data["password"],
                role=flow.role,
                first_name=serializer.validated_data["first_name"],
                last_name=serializer.validated_data["last_name"],
                age=serializer.validated_data["age"],
                is_email_verified=True,
                is_phone_verified=True,
            )
            flow.is_completed = True
            flow.save(update_fields=["is_completed"])

        send_mail(
            subject="Welcome to CarLelo",
            message=f"Hi {user.first_name}, your CarLelo account is ready!",
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=True,
        )

        tokens = get_tokens_for_user(user)
        return Response(
            {
                "user": UserSerializer(user, context={"request": request}).data,
                "tokens": tokens,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginAPIView(APIView):
    """Authenticate user via Email OR Phone Number + Password and return JWT pair."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        return Response(
            {
                "user": UserSerializer(user, context={"request": request}).data,
                "tokens": get_tokens_for_user(user),
            },
            status=status.HTTP_200_OK,
        )


class LogoutAPIView(APIView):
    """Blacklist the supplied refresh token on logout."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if not refresh_token:
            return Response({"detail": "Refresh token is required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            token = RefreshToken(refresh_token)
            token.blacklist()
        except Exception:
            return Response({"detail": "Invalid or expired refresh token."}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"detail": "Logged out successfully."}, status=status.HTTP_200_OK)


class CurrentUserProfileAPIView(APIView):
    """Get or update the authenticated user's profile (email/phone/role are read-only here)."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user, context={"request": request}).data)

    def patch(self, request):
        serializer = UserSerializer(request.user, data=request.data, partial=True, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class RoleSwitchAPIView(APIView):
    """Allow buyers to switch to seller (unlocking Seller Dashboard) or back to buyer."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.role == CustomUser.Role.ADMIN:
            return Response({"detail": "Admin role cannot be changed via API."}, status=status.HTTP_403_FORBIDDEN)

        serializer = RoleSwitchSerializer(data=request.data)
        if not serializer.is_valid():
            # Reject explicit attempts to set role='admin' with 403
            if request.data.get("role") == CustomUser.Role.ADMIN:
                return Response({"detail": "Admin role cannot be self-assigned."}, status=status.HTTP_403_FORBIDDEN)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        request.user.role = serializer.validated_data["role"]
        request.user.save(update_fields=["role"])
        return Response(
            {
                "role": request.user.role,
                "tokens": get_tokens_for_user(request.user),
                "detail": f"Role switched to {request.user.role}.",
            },
            status=status.HTTP_200_OK,
        )


class PasswordResetRequestAPIView(APIView):
    """Send password reset OTP to an existing user's email or phone."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = find_user_by_identifier(serializer.validated_data["identifier"])
        if user:
            issue_otp(VerificationOTP.Purpose.PASSWORD_RESET, user.email, expiry_minutes=5)
        return Response(
            {"detail": "If an account matches that identifier, a reset OTP has been sent to the registered email."},
            status=status.HTTP_200_OK,
        )


class PasswordResetVerifyAPIView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = find_user_by_identifier(serializer.validated_data["identifier"])
        if not user:
            return Response({"detail": "Invalid identifier or OTP."}, status=status.HTTP_400_BAD_REQUEST)
        verify_otp_code(VerificationOTP.Purpose.PASSWORD_RESET, user.email, serializer.validated_data["otp"])
        return Response({"detail": "OTP verified. You may now set a new password."})


class PasswordResetConfirmAPIView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = find_user_by_identifier(serializer.validated_data["identifier"])
        if not user:
            return Response({"detail": "Account not found."}, status=status.HTTP_400_BAD_REQUEST)

        otp_obj = VerificationOTP.objects.filter(
            purpose=VerificationOTP.Purpose.PASSWORD_RESET,
            target=user.email,
            is_verified=True,
        ).first()
        if not otp_obj or otp_obj.is_expired():
            return Response({"detail": "Verify your reset OTP first."}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password"])
        otp_obj.delete()

        return Response({"detail": "Password reset successfully."})
