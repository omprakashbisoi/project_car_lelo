from django.urls import path
from apps.analytics.views import AdminPlatformAnalyticsAPIView, SellerDashboardAnalyticsAPIView

urlpatterns = [
    path("seller/dashboard/", SellerDashboardAnalyticsAPIView.as_view(), name="analytics-seller-dashboard"),
    path("admin/overview/", AdminPlatformAnalyticsAPIView.as_view(), name="analytics-admin-overview"),
]
