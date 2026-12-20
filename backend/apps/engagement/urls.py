from django.urls import path
from apps.engagement.views import (
    CartDeleteAPIView,
    CartListCreateAPIView,
    SellerReviewListCreateAPIView,
    WishlistListCreateAPIView,
    WishlistToggleOrDeleteAPIView,
)

urlpatterns = [
    path("wishlist/", WishlistListCreateAPIView.as_view(), name="wishlist-list-create"),
    path("wishlist/<int:vehicle_id>/", WishlistToggleOrDeleteAPIView.as_view(), name="wishlist-toggle-delete"),
    path("cart/", CartListCreateAPIView.as_view(), name="cart-list-create"),
    path("cart/<int:vehicle_id>/", CartDeleteAPIView.as_view(), name="cart-delete"),
    path("sellers/<int:seller_id>/reviews/", SellerReviewListCreateAPIView.as_view(), name="seller-reviews"),
]
