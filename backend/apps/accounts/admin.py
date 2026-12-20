from django.contrib import admin
from apps.accounts.models import CustomUser, RegistrationFlow, VerificationOTP


@admin.register(CustomUser)
class CustomUserAdmin(admin.ModelAdmin):
    list_display = ("id", "username", "email", "phone", "role", "is_email_verified", "is_phone_verified", "is_active")
    list_filter = ("role", "is_active", "is_email_verified", "is_phone_verified")
    search_fields = ("username", "email", "phone", "first_name")


admin.site.register(VerificationOTP)
admin.site.register(RegistrationFlow)
