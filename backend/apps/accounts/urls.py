"""URL routes for /api/v1/auth/."""

from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from apps.accounts.views import (
    CurrentUserProfileAPIView,
    LoginAPIView,
    LogoutAPIView,
    PasswordResetConfirmAPIView,
    PasswordResetRequestAPIView,
    PasswordResetVerifyAPIView,
    RegisterAddSecondaryAPIView,
    RegisterCompleteAPIView,
    RegisterStartAPIView,
    RegisterVerifyPrimaryAPIView,
    RegisterVerifySecondaryAPIView,
    RoleSwitchAPIView,
)

urlpatterns = [
    path("register/start/", RegisterStartAPIView.as_view(), name="auth-register-start"),
    path("register/verify-primary/", RegisterVerifyPrimaryAPIView.as_view(), name="auth-register-verify-primary"),
    path("register/add-secondary/", RegisterAddSecondaryAPIView.as_view(), name="auth-register-add-secondary"),
    path("register/verify-secondary/", RegisterVerifySecondaryAPIView.as_view(), name="auth-register-verify-secondary"),
    path("register/complete/", RegisterCompleteAPIView.as_view(), name="auth-register-complete"),
    path("login/", LoginAPIView.as_view(), name="auth-login"),
    path("token/refresh/", TokenRefreshView.as_view(), name="auth-token-refresh"),
    path("logout/", LogoutAPIView.as_view(), name="auth-logout"),
    path("me/", CurrentUserProfileAPIView.as_view(), name="auth-me"),
    path("role-switch/", RoleSwitchAPIView.as_view(), name="auth-role-switch"),
    path("password-reset/request/", PasswordResetRequestAPIView.as_view(), name="auth-password-reset-request"),
    path("password-reset/verify-otp/", PasswordResetVerifyAPIView.as_view(), name="auth-password-reset-verify"),
    path("password-reset/confirm/", PasswordResetConfirmAPIView.as_view(), name="auth-password-reset-confirm"),
]
