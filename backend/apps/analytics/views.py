"""Seller-only interest dashboard and Admin platform statistics."""

from django.db.models import Count
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import CustomUser
from apps.chat.models import ChatMessage, ChatRoom
from apps.deals.models import Deal
from apps.vehicles.models import Vehicle
from apps.vehicles.services import calculate_price_rating
from common.permissions import IsAdminRole, IsSeller


class SellerDashboardAnalyticsAPIView(APIView):
    """
    Seller-only dashboard showing posted cars, aggregated buyer interest metrics
    (views, wishlists, chats, interest rate %), and approx fair price ratings.
    Never exposes individual buyer wishlist identities.
    """

    permission_classes = [IsAuthenticated, IsSeller]

    def get(self, request):
        vehicles = (
            Vehicle.objects.filter(seller=request.user)
            .select_related("brand", "car_model", "variant")
            .annotate(
                views_count=Count("views", distinct=True),
                wishlist_count=Count("wishlisted_by", distinct=True),
                cart_count=Count("in_carts", distinct=True),
                chat_rooms_count=Count("chat_rooms", distinct=True),
            )
            .order_by("-created_at")
        )

        car_analytics = []
        total_views = 0
        total_wishlists = 0
        total_chats = 0

        for v in vehicles:
            engaged = v.wishlist_count + v.cart_count + v.chat_rooms_count
            interest_rate = round((engaged / v.views_count) * 100, 1) if v.views_count > 0 else 0.0
            total_views += v.views_count
            total_wishlists += v.wishlist_count
            total_chats += v.chat_rooms_count

            car_analytics.append(
                {
                    "vehicle_id": v.id,
                    "title": f"{v.brand.name} {v.car_model.name} ({v.manufacturing_year})",
                    "status": v.status,
                    "asking_price": str(v.asking_price),
                    "price_rating": calculate_price_rating(v),
                    "views_count": v.views_count,
                    "wishlist_count": v.wishlist_count,
                    "cart_count": v.cart_count,
                    "chat_enquiries_count": v.chat_rooms_count,
                    "viewer_interest_rate_pct": interest_rate,
                }
            )

        return Response(
            {
                "summary": {
                    "total_listings": len(car_analytics),
                    "active_listings": sum(1 for c in car_analytics if c["status"] == Vehicle.Status.ACTIVE),
                    "pending_approval": sum(1 for c in car_analytics if c["status"] == Vehicle.Status.PENDING_APPROVAL),
                    "sold_listings": sum(1 for c in car_analytics if c["status"] == Vehicle.Status.SOLD),
                    "total_views": total_views,
                    "total_wishlists": total_wishlists,
                    "total_chats": total_chats,
                },
                "vehicles": car_analytics,
            }
        )


class AdminPlatformAnalyticsAPIView(APIView):
    """Admin-only platform overview metrics."""

    permission_classes = [IsAuthenticated, IsAdminRole]

    def get(self, request):
        return Response(
            {
                "users": {
                    "total": CustomUser.objects.count(),
                    "buyers": CustomUser.objects.filter(role=CustomUser.Role.BUYER).count(),
                    "sellers": CustomUser.objects.filter(role=CustomUser.Role.SELLER).count(),
                },
                "vehicles": {
                    "total": Vehicle.objects.count(),
                    "pending_approval": Vehicle.objects.filter(status=Vehicle.Status.PENDING_APPROVAL).count(),
                    "active": Vehicle.objects.filter(status=Vehicle.Status.ACTIVE).count(),
                    "sold": Vehicle.objects.filter(status=Vehicle.Status.SOLD).count(),
                    "rejected": Vehicle.objects.filter(status=Vehicle.Status.REJECTED).count(),
                },
                "chat": {
                    "total_rooms": ChatRoom.objects.count(),
                    "blocked_pii_messages": ChatMessage.objects.filter(is_blocked=True).count(),
                },
                "deals": {
                    "total": Deal.objects.count(),
                    "completed": Deal.objects.filter(status=Deal.Status.COMPLETED).count(),
                },
            }
        )
