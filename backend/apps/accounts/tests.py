import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.accounts.models import CustomUser, VerificationOTP


@pytest.mark.django_db
class TestWorkflowAAuthentication:
    def setup_method(self):
        self.client = APIClient()

    def test_signup_email_first_then_phone_and_login_with_either(self):
        # 1. Start with Email
        res = self.client.post(
            "/api/v1/auth/register/start/",
            {"channel": "email", "value": "buyer1@example.com", "role": "buyer"},
            format="json",
        )
        assert res.status_code == 200
        flow_token = res.data["flow_token"]
        email_otp = VerificationOTP.objects.get(
            purpose=VerificationOTP.Purpose.REGISTER_EMAIL, target="buyer1@example.com"
        ).otp_code

        # 2. Verify Email OTP
        res = self.client.post(
            "/api/v1/auth/register/verify-primary/",
            {"flow_token": flow_token, "otp": email_otp},
            format="json",
        )
        assert res.status_code == 200
        assert res.data["next_required_channel"] == "phone"

        # 3. Cannot complete without phone verified
        res = self.client.post(
            "/api/v1/auth/register/complete/",
            {
                "flow_token": flow_token,
                "username": "buyer_one",
                "first_name": "Buyer",
                "age": 24,
                "password": "StrongPass123!",
                "confirm_password": "StrongPass123!",
            },
            format="json",
        )
        assert res.status_code == 400

        # 4. Add Phone & verify
        res = self.client.post(
            "/api/v1/auth/register/add-secondary/",
            {"flow_token": flow_token, "value": "9876543210"},
            format="json",
        )
        assert res.status_code == 200
        phone_otp = VerificationOTP.objects.get(
            purpose=VerificationOTP.Purpose.REGISTER_PHONE, target="9876543210"
        ).otp_code

        res = self.client.post(
            "/api/v1/auth/register/verify-secondary/",
            {"flow_token": flow_token, "otp": phone_otp},
            format="json",
        )
        assert res.status_code == 200
        assert res.data["ready_to_complete"] is True

        # 5. Complete registration
        res = self.client.post(
            "/api/v1/auth/register/complete/",
            {
                "flow_token": flow_token,
                "username": "buyer_one",
                "first_name": "Buyer",
                "last_name": "One",
                "age": 24,
                "password": "StrongPass123!",
                "confirm_password": "StrongPass123!",
            },
            format="json",
        )
        assert res.status_code == 201
        assert res.data["user"]["role"] == "buyer"
        assert "access" in res.data["tokens"]

        # 6. Login via Email OR Phone
        login_email = self.client.post(
            "/api/v1/auth/login/",
            {"identifier": "buyer1@example.com", "password": "StrongPass123!"},
            format="json",
        )
        assert login_email.status_code == 200

        login_phone = self.client.post(
            "/api/v1/auth/login/",
            {"identifier": "9876543210", "password": "StrongPass123!"},
            format="json",
        )
        assert login_phone.status_code == 200

    def test_signup_phone_first_requires_email_and_blocks_admin(self):
        # Admin signup blocked
        bad = self.client.post(
            "/api/v1/auth/register/start/",
            {"channel": "phone", "value": "9998887776", "role": "admin"},
            format="json",
        )
        assert bad.status_code == 400

        # Valid phone-first flow
        res = self.client.post(
            "/api/v1/auth/register/start/",
            {"channel": "phone", "value": "9998887776", "role": "seller"},
            format="json",
        )
        assert res.status_code == 200
        flow_token = res.data["flow_token"]
        phone_otp = VerificationOTP.objects.get(
            purpose=VerificationOTP.Purpose.REGISTER_PHONE, target="9998887776"
        ).otp_code

        res = self.client.post(
            "/api/v1/auth/register/verify-primary/",
            {"flow_token": flow_token, "otp": phone_otp},
            format="json",
        )
        assert res.status_code == 200
        assert res.data["next_required_channel"] == "email"

        res = self.client.post(
            "/api/v1/auth/register/add-secondary/",
            {"flow_token": flow_token, "value": "seller1@example.com"},
            format="json",
        )
        assert res.status_code == 200
        email_otp = VerificationOTP.objects.get(
            purpose=VerificationOTP.Purpose.REGISTER_EMAIL, target="seller1@example.com"
        ).otp_code

        res = self.client.post(
            "/api/v1/auth/register/verify-secondary/",
            {"flow_token": flow_token, "otp": email_otp},
            format="json",
        )
        assert res.status_code == 200

        res = self.client.post(
            "/api/v1/auth/register/complete/",
            {
                "flow_token": flow_token,
                "username": "seller_one",
                "first_name": "Seller",
                "age": 28,
                "password": "StrongPass123!",
                "confirm_password": "StrongPass123!",
            },
            format="json",
        )
        assert res.status_code == 201
        assert res.data["user"]["role"] == "seller"

    def test_role_switch_in_profile_and_password_reset(self):
        user = CustomUser.objects.create_user(
            username="switch_user",
            email="switch@example.com",
            phone="9123456789",
            password="OldPassword123!",
            first_name="Switch",
            role="buyer",
        )
        self.client.force_authenticate(user=user)

        # Buyer cannot self-assign admin
        res = self.client.post("/api/v1/auth/role-switch/", {"role": "admin"}, format="json")
        assert res.status_code == 403

        # Buyer can switch to seller
        res = self.client.post("/api/v1/auth/role-switch/", {"role": "seller"}, format="json")
        assert res.status_code == 200
        assert res.data["role"] == "seller"

        # Password reset flow
        self.client.force_authenticate(user=None)
        self.client.post("/api/v1/auth/password-reset/request/", {"identifier": "9123456789"}, format="json")
        reset_otp = VerificationOTP.objects.get(
            purpose=VerificationOTP.Purpose.PASSWORD_RESET, target="switch@example.com"
        ).otp_code

        v_res = self.client.post(
            "/api/v1/auth/password-reset/verify-otp/",
            {"identifier": "9123456789", "otp": reset_otp},
            format="json",
        )
        assert v_res.status_code == 200

        c_res = self.client.post(
            "/api/v1/auth/password-reset/confirm/",
            {
                "identifier": "switch@example.com",
                "new_password": "NewPassword456!",
                "confirm_password": "NewPassword456!",
            },
            format="json",
        )
        assert c_res.status_code == 200

        login_res = self.client.post(
            "/api/v1/auth/login/",
            {"identifier": "switch@example.com", "password": "NewPassword456!"},
            format="json",
        )
        assert login_res.status_code == 200
