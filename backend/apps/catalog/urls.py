from django.urls import path
from apps.catalog.views import (
    BrandListAPIView,
    BrandModelsAPIView,
    DynamicFilterOptionsAPIView,
    ModelVariantsAPIView,
)

urlpatterns = [
    path("brands/", BrandListAPIView.as_view(), name="catalog-brands"),
    path("brands/<int:brand_id>/models/", BrandModelsAPIView.as_view(), name="catalog-brand-models"),
    path("models/<int:model_id>/variants/", ModelVariantsAPIView.as_view(), name="catalog-model-variants"),
    path("filters/", DynamicFilterOptionsAPIView.as_view(), name="catalog-dynamic-filters"),
]
