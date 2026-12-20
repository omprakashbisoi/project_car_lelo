"""REST API views for Public/Buyer Discovery, Seller Listing Lifecycle, and Admin Moderation."""

from django.conf import settings
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, generics, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import CustomUser
from apps.accounts.serializers import UserSerializer
from apps.locations.models import Location
from apps.locations.serializers import LocationInputSerializer, LocationSerializer
from apps.vehicles.filters import VehicleFilter
from apps.vehicles.models import ConditionReport, Vehicle, VehicleImage
from apps.vehicles.serializers import (
    AdminRejectSerializer,
    ConditionReportSerializer,
    SellerVehicleWriteSerializer,
    VehicleDetailSerializer,
    VehicleImageSerializer,
    VehicleSummarySerializer,
)
from apps.vehicles.services import sort_vehicles_by_distance
from common.permissions import IsAdminRole, IsSeller, IsVehicleOwner


def _attach_location_to_vehicle(vehicle: Vehicle, user, loc_data: dict | None, use_my_location: bool):
    """Attach either user's saved location (cloned for car) or provided auto/manual car location."""
    if use_my_location and user.location:
        u_loc = user.location
        car_loc = Location.objects.create(
            location_type=Location.LocationType.CAR,
            source=u_loc.source,
            city=u_loc.city,
            state=u_loc.state,
            country=u_loc.country,
            pin=u_loc.pin,
            address=u_loc.address,
            latitude=u_loc.latitude,
            longitude=u_loc.longitude,
        )
    elif loc_data:
        loc_ser = LocationInputSerializer(data=loc_data)
        loc_ser.is_valid(raise_exception=True)
        resolved = loc_ser.resolve_fields()
        car_loc = Location.objects.create(location_type=Location.LocationType.CAR, **resolved)
    else:
        return

    if vehicle.car_location:
        vehicle.car_location.delete()
    vehicle.car_location = car_loc
    if not vehicle.city and car_loc.city:
        vehicle.city = car_loc.city
    if not vehicle.registration_state and car_loc.state:
        vehicle.registration_state = car_loc.state
    vehicle.save(update_fields=["car_location", "city", "registration_state"])


class PublicVehicleListAPIView(generics.ListAPIView):
    """Browse & filter ACTIVE cars (accessible to both guests and registered users)."""

    permission_classes = [AllowAny]
    serializer_class = VehicleSummarySerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_class = VehicleFilter
    search_fields = ["brand__name", "car_model__name", "variant__name", "city", "description"]
    ordering_fields = ["created_at", "asking_price", "manufacturing_year", "kilometers_driven"]
    ordering = ["-created_at"]

    def get_queryset(self):
        return (
            Vehicle.objects.filter(status=Vehicle.Status.ACTIVE)
            .select_related("brand", "car_model", "variant", "car_location", "seller")
            .prefetch_related("images")
        )


class NearbyVehicleDiscoveryAPIView(APIView):
    """
    Location-aware car discovery for Guests & Registered Buyers.
    Returns `has_nearby_cars: false` + `popup_message` when no cars are in local radius,
    while still returning all ACTIVE cars sorted nearest-first.
    """

    permission_classes = [AllowAny]

    def get(self, request):
        lat = request.query_params.get("lat")
        lon = request.query_params.get("lon")
        radius_km = float(request.query_params.get("radius_km", settings.NEARBY_RADIUS_KM))

        if (lat is None or lon is None) and request.user.is_authenticated and request.user.location:
            lat = request.user.location.latitude
            lon = request.user.location.longitude

        if lat is None or lon is None:
            return Response(
                {"detail": "Provide lat and lon query parameters or set your profile location first."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        base_qs = (
            Vehicle.objects.filter(status=Vehicle.Status.ACTIVE)
            .select_related("brand", "car_model", "variant", "car_location", "seller")
            .prefetch_related("images")
        )
        # Apply optional cascading filters even during nearby search
        filtered_qs = VehicleFilter(request.query_params, queryset=base_qs).qs

        result = sort_vehicles_by_distance(filtered_qs, float(lat), float(lon), radius_km)
        serialized = VehicleSummarySerializer(result["vehicles"], many=True, context={"request": request}).data

        return Response(
            {
                "has_nearby_cars": result["has_nearby_cars"],
                "popup_message": result["popup_message"],
                "radius_km": result["radius_km"],
                "count": len(serialized),
                "results": serialized,
            },
            status=status.HTTP_200_OK,
        )


class VehicleDetailAPIView(APIView):
    """
    Full vehicle specification, condition report, price rating, and seller ratings.
    Strictly requires authentication (guests receive 401 and are prompted to login/register).
    """

    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        vehicle = get_object_or_404(
            Vehicle.objects.select_related(
                "brand", "car_model", "variant", "car_location", "seller", "condition_report"
            ).prefetch_related("images"),
            pk=pk,
        )
        if vehicle.status != Vehicle.Status.ACTIVE and vehicle.seller != request.user and request.user.role != CustomUser.Role.ADMIN:
            return Response({"detail": "Vehicle is not publicly available."}, status=status.HTTP_404_NOT_FOUND)

        # Record buyer view for seller analytics (skip seller viewing their own car)
        if vehicle.seller != request.user:
            from apps.engagement.models import VehicleView

            VehicleView.objects.get_or_create(vehicle=vehicle, viewer=request.user)

        return Response(VehicleDetailSerializer(vehicle, context={"request": request}).data)


class SellerVehicleListCreateAPIView(generics.ListCreateAPIView):
    """Seller-only: list own vehicles or create a new DRAFT listing."""

    permission_classes = [IsAuthenticated, IsSeller]

    def get_serializer_class(self):
        return SellerVehicleWriteSerializer if self.request.method == "POST" else VehicleSummarySerializer

    def get_queryset(self):
        return (
            Vehicle.objects.filter(seller=self.request.user)
            .select_related("brand", "car_model", "variant", "car_location")
            .prefetch_related("images")
            .order_by("-created_at")
        )

    def create(self, request, *args, **kwargs):
        serializer = SellerVehicleWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        loc_data = serializer.validated_data.pop("location", None)
        use_my_location = serializer.validated_data.pop("use_my_location", False)

        with transaction.atomic():
            vehicle = serializer.save(seller=request.user, status=Vehicle.Status.DRAFT)
            _attach_location_to_vehicle(vehicle, request.user, loc_data, use_my_location)

        return Response(VehicleDetailSerializer(vehicle, context={"request": request}).data, status=status.HTTP_201_CREATED)


class SellerVehicleDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    """Seller-only: view, update, or delete own vehicle listing."""

    permission_classes = [IsAuthenticated, IsSeller, IsVehicleOwner]

    def get_serializer_class(self):
        return VehicleDetailSerializer if self.request.method == "GET" else SellerVehicleWriteSerializer

    def get_queryset(self):
        return Vehicle.objects.filter(seller=self.request.user).select_related(
            "brand", "car_model", "variant", "car_location", "condition_report"
        ).prefetch_related("images")


class SellerVehicleLocationAPIView(APIView):
    """Attach or update a vehicle's location using current user location or manual/auto entry."""

    permission_classes = [IsAuthenticated, IsSeller]

    def post(self, request, pk):
        vehicle = get_object_or_404(Vehicle, pk=pk, seller=request.user)
        use_my = bool(request.data.get("use_my_location", False))
        _attach_location_to_vehicle(vehicle, request.user, None if use_my else request.data, use_my)
        if not vehicle.car_location:
            return Response({"detail": "No location provided or saved on profile."}, status=status.HTTP_400_BAD_REQUEST)
        return Response(LocationSerializer(vehicle.car_location).data)


class SellerVehicleImageUploadAPIView(APIView):
    """Upload one or more photos for a vehicle."""

    permission_classes = [IsAuthenticated, IsSeller]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request, pk):
        vehicle = get_object_or_404(Vehicle, pk=pk, seller=request.user)
        serializer = VehicleImageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        is_primary = bool(serializer.validated_data.get("is_primary", False))
        if is_primary:
            vehicle.images.update(is_primary=False)
        img_obj = serializer.save(vehicle=vehicle)
        return Response(VehicleImageSerializer(img_obj, context={"request": request}).data, status=status.HTTP_201_CREATED)

    def delete(self, request, pk, image_id=None):
        vehicle = get_object_or_404(Vehicle, pk=pk, seller=request.user)
        img_obj = get_object_or_404(VehicleImage, pk=image_id, vehicle=vehicle)
        if img_obj.image:
            img_obj.image.delete(save=False)
        img_obj.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class SellerConditionCheckSubmitAPIView(APIView):
    """
    Seller completes mandatory vehicle condition checklist and submits listing
    to PENDING_APPROVAL for Admin review.
    """

    permission_classes = [IsAuthenticated, IsSeller]

    def post(self, request, pk):
        vehicle = get_object_or_404(Vehicle, pk=pk, seller=request.user)
        if vehicle.status == Vehicle.Status.SOLD:
            return Response({"detail": "Sold vehicles cannot be resubmitted."}, status=status.HTTP_400_BAD_REQUEST)

        existing_report = getattr(vehicle, "condition_report", None)
        serializer = ConditionReportSerializer(instance=existing_report, data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            report = serializer.save(vehicle=vehicle)
            vehicle.status = Vehicle.Status.PENDING_APPROVAL
            vehicle.rejection_reason = ""
            vehicle.save(update_fields=["status", "rejection_reason"])

        return Response(
            {
                "vehicle_id": vehicle.id,
                "status": vehicle.status,
                "condition_report": ConditionReportSerializer(report).data,
                "detail": "Condition check completed. Listing submitted for Admin approval.",
            },
            status=status.HTTP_200_OK,
        )


class SellerVehicleStatusActionAPIView(APIView):
    """Allow seller to mark a car INACTIVE, REACTIVATE (if approved), or SOLD."""

    permission_classes = [IsAuthenticated, IsSeller]

    def post(self, request, pk, action_name):
        vehicle = get_object_or_404(Vehicle, pk=pk, seller=request.user)
        if action_name == "mark-sold":
            vehicle.status = Vehicle.Status.SOLD
            vehicle.sold_at = timezone.now()
            vehicle.save(update_fields=["status", "sold_at"])
        elif action_name == "deactivate":
            vehicle.status = Vehicle.Status.INACTIVE
            vehicle.save(update_fields=["status"])
        else:
            return Response({"detail": "Invalid status action."}, status=status.HTTP_400_BAD_REQUEST)

        return Response({"vehicle_id": vehicle.id, "status": vehicle.status})


# ---------------- ADMIN MODERATION VIEWS ---------------- #


class AdminPendingVehiclesAPIView(generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsAdminRole]
    serializer_class = VehicleDetailSerializer

    def get_queryset(self):
        return (
            Vehicle.objects.filter(status=Vehicle.Status.PENDING_APPROVAL)
            .select_related("brand", "car_model", "variant", "car_location", "seller", "condition_report")
            .prefetch_related("images")
            .order_by("created_at")
        )


class AdminApproveVehicleAPIView(APIView):
    permission_classes = [IsAuthenticated, IsAdminRole]

    def post(self, request, pk):
        vehicle = get_object_or_404(Vehicle, pk=pk)
        if not hasattr(vehicle, "condition_report"):
            return Response(
                {"detail": "Cannot approve a listing without a completed Condition Report."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        vehicle.status = Vehicle.Status.ACTIVE
        vehicle.rejection_reason = ""
        vehicle.approved_by = request.user
        vehicle.approved_at = timezone.now()
        vehicle.save(update_fields=["status", "rejection_reason", "approved_by", "approved_at"])
        return Response({"vehicle_id": vehicle.id, "status": vehicle.status, "detail": "Listing approved and live."})


class AdminRejectVehicleAPIView(APIView):
    permission_classes = [IsAuthenticated, IsAdminRole]

    def post(self, request, pk):
        vehicle = get_object_or_404(Vehicle, pk=pk)
        serializer = AdminRejectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        vehicle.status = Vehicle.Status.REJECTED
        vehicle.rejection_reason = serializer.validated_data["reason"]
        vehicle.save(update_fields=["status", "rejection_reason"])
        return Response({"vehicle_id": vehicle.id, "status": vehicle.status, "reason": vehicle.rejection_reason})


class AdminUserListAPIView(generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsAdminRole]
    serializer_class = UserSerializer
    queryset = CustomUser.objects.all().order_by("-created_at")
