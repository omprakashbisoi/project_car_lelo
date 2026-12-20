"""Cascading catalog views: select Brand -> Models -> Variants/Specs dynamically."""

from rest_framework import generics
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.catalog.models import Brand, CarModel, CarVariant
from apps.catalog.serializers import BrandSerializer, CarModelSerializer, CarVariantSerializer


class BrandListAPIView(generics.ListAPIView):
    permission_classes = [AllowAny]
    pagination_class = None
    serializer_class = BrandSerializer
    queryset = Brand.objects.filter(is_active=True)


class BrandModelsAPIView(generics.ListAPIView):
    """Return models belonging only to the selected brand."""

    permission_classes = [AllowAny]
    pagination_class = None
    serializer_class = CarModelSerializer

    def get_queryset(self):
        return CarModel.objects.filter(brand_id=self.kwargs["brand_id"], is_active=True).select_related("brand")


class ModelVariantsAPIView(generics.ListAPIView):
    """Return variants, fuel types, and transmissions belonging to the selected model."""

    permission_classes = [AllowAny]
    pagination_class = None
    serializer_class = CarVariantSerializer

    def get_queryset(self):
        return CarVariant.objects.filter(car_model_id=self.kwargs["model_id"])


class DynamicFilterOptionsAPIView(APIView):
    """
    Single cascading filter endpoint:
    - Always returns brands, fuel_types, transmissions.
    - If ?brand_id= is provided -> activates and returns models for that brand.
    - If ?model_id= is provided -> activates and returns variants for that model.
    """

    permission_classes = [AllowAny]

    def get(self, request):
        brand_id = request.query_params.get("brand_id")
        model_id = request.query_params.get("model_id")

        brands = BrandSerializer(Brand.objects.filter(is_active=True), many=True).data
        models_data = []
        variants_data = []

        if brand_id:
            models_data = CarModelSerializer(
                CarModel.objects.filter(brand_id=brand_id, is_active=True).select_related("brand"),
                many=True,
            ).data
        if model_id:
            variants_data = CarVariantSerializer(
                CarVariant.objects.filter(car_model_id=model_id),
                many=True,
            ).data

        return Response(
            {
                "brands": brands,
                "models": models_data,
                "variants": variants_data,
                "fuel_types": [{"value": k, "label": v} for k, v in CarVariant.FuelType.choices],
                "transmissions": [{"value": k, "label": v} for k, v in CarVariant.Transmission.choices],
                "years": list(range(2026, 2009, -1)),
            }
        )
