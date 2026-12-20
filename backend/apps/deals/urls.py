from django.urls import path
from apps.deals.views import (
    CompleteDealAPIView,
    DealDetailAPIView,
    DealListCreateAPIView,
    PlatformFeePaymentHookAPIView,
    SellerAcceptDealAPIView,
)

urlpatterns = [
    path("", DealListCreateAPIView.as_view(), name="deal-list-create"),
    path("<int:deal_id>/", DealDetailAPIView.as_view(), name="deal-detail"),
    path("<int:deal_id>/accept/", SellerAcceptDealAPIView.as_view(), name="deal-accept"),
    path("<int:deal_id>/pay-platform-fee/", PlatformFeePaymentHookAPIView.as_view(), name="deal-pay-fee"),
    path("<int:deal_id>/complete/", CompleteDealAPIView.as_view(), name="deal-complete"),
]
