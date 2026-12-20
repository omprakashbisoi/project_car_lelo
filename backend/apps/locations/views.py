"""Location APIs for authenticated users and guest discovery."""

from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.locations.models import Location
from apps.locations.serializers import LocationInputSerializer, LocationSerializer


class SetMyLocationAPIView(APIView):
    """Save or update the authenticated user's base location (auto GPS or manual)."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = LocationInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        resolved = serializer.resolve_fields()

        if request.user.location:
            location = request.user.location
            for field, value in resolved.items():
                setattr(location, field, value)
            location.save()
        else:
            location = Location.objects.create(location_type=Location.LocationType.USER, **resolved)
            request.user.location = location
            request.user.save(update_fields=["location"])

        return Response(LocationSerializer(location).data, status=status.HTTP_200_OK)


class ResolveGuestLocationAPIView(APIView):
    """Resolve auto GPS or manual coordinates for unregistered/guest buyers."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LocationInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        resolved = serializer.resolve_fields()
        return Response(resolved, status=status.HTTP_200_OK)
