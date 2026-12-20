"""Root URL configuration for CarLelo V2 REST API (/api/v1/)."""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path, re_path
from django.views.static import serve
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView


def health_check(_request):
    """Lightweight health check endpoint for load balancers and hosting platforms."""
    return JsonResponse({"status": "ok", "service": "carlelo-v2-api"})


api_v1_patterns = [
    path("auth/", include("apps.accounts.urls")),
    path("locations/", include("apps.locations.urls")),
    path("catalog/", include("apps.catalog.urls")),
    path("cars/", include("apps.vehicles.urls")),
    path("engagement/", include("apps.engagement.urls")),
    path("chat/", include("apps.chat.urls")),
    path("deals/", include("apps.deals.urls")),
    path("analytics/", include("apps.analytics.urls")),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("health/", health_check, name="health-check"),
    path("api/v1/", include(api_v1_patterns)),
    # OpenAPI / Swagger documentation
    path("api/v1/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/v1/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/v1/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
    re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
