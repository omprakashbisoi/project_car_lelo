from django.urls import path
from apps.locations.views import ResolveGuestLocationAPIView, SetMyLocationAPIView

urlpatterns = [
    path("me/", SetMyLocationAPIView.as_view(), name="location-set-me"),
    path("resolve/", ResolveGuestLocationAPIView.as_view(), name="location-resolve"),
]
