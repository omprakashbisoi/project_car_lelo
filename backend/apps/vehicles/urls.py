from django.urls import path
from apps.vehicles.views import (
    AdminApproveVehicleAPIView,
    AdminPendingVehiclesAPIView,
    AdminRejectVehicleAPIView,
    AdminUserListAPIView,
    NearbyVehicleDiscoveryAPIView,
    PublicVehicleListAPIView,
    SellerConditionCheckSubmitAPIView,
    SellerVehicleDetailAPIView,
    SellerVehicleImageUploadAPIView,
    SellerVehicleListCreateAPIView,
    SellerVehicleLocationAPIView,
    SellerVehicleStatusActionAPIView,
    VehicleDetailAPIView,
)

urlpatterns = [
    # Public / Buyer Discovery
    path("", PublicVehicleListAPIView.as_view(), name="car-list"),
    path("nearby/", NearbyVehicleDiscoveryAPIView.as_view(), name="car-nearby"),
    path("<int:pk>/", VehicleDetailAPIView.as_view(), name="car-detail"),
    # Seller Dashboard & Listing Lifecycle
    path("seller/", SellerVehicleListCreateAPIView.as_view(), name="seller-car-list-create"),
    path("seller/<int:pk>/", SellerVehicleDetailAPIView.as_view(), name="seller-car-detail"),
    path("seller/<int:pk>/location/", SellerVehicleLocationAPIView.as_view(), name="seller-car-location"),
    path("seller/<int:pk>/images/", SellerVehicleImageUploadAPIView.as_view(), name="seller-car-image-upload"),
    path("seller/<int:pk>/images/<int:image_id>/", SellerVehicleImageUploadAPIView.as_view(), name="seller-car-image-delete"),
    path("seller/<int:pk>/condition-check/", SellerConditionCheckSubmitAPIView.as_view(), name="seller-car-condition-check"),
    path("seller/<int:pk>/<str:action_name>/", SellerVehicleStatusActionAPIView.as_view(), name="seller-car-status-action"),
    # Admin Moderation
    path("admin/pending/", AdminPendingVehiclesAPIView.as_view(), name="admin-car-pending"),
    path("admin/<int:pk>/approve/", AdminApproveVehicleAPIView.as_view(), name="admin-car-approve"),
    path("admin/<int:pk>/reject/", AdminRejectVehicleAPIView.as_view(), name="admin-car-reject"),
    path("admin/users/", AdminUserListAPIView.as_view(), name="admin-user-list"),
]
