from django.db.models import Avg, Count
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import CustomUser
from apps.engagement.models import CartItem, SellerReview, Wishlist
from apps.engagement.serializers import CartItemSerializer, SellerReviewSerializer, WishlistSerializer
from apps.vehicles.models import Vehicle


class WishlistListCreateAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        items = Wishlist.objects.filter(buyer=request.user).select_related(
            "vehicle", "vehicle__brand", "vehicle__car_model", "vehicle__variant"
        ).prefetch_related("vehicle__images")
        return Response(WishlistSerializer(items, many=True, context={"request": request}).data)

    def post(self, request):
        serializer = WishlistSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        vehicle = serializer.validated_data["vehicle"]
        item, created = Wishlist.objects.get_or_create(buyer=request.user, vehicle=vehicle)
        return Response(
            {
                "created": created,
                "item": WishlistSerializer(item, context={"request": request}).data,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class WishlistToggleOrDeleteAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, vehicle_id):
        vehicle = get_object_or_404(Vehicle, pk=vehicle_id, status=Vehicle.Status.ACTIVE)
        item, created = Wishlist.objects.get_or_create(buyer=request.user, vehicle=vehicle)
        if created:
            return Response({"wishlisted": True, "detail": "Added to wishlist."}, status=status.HTTP_201_CREATED)
        item.delete()
        return Response({"wishlisted": False, "detail": "Removed from wishlist."}, status=status.HTTP_200_OK)

    def delete(self, request, vehicle_id):
        deleted, _ = Wishlist.objects.filter(buyer=request.user, vehicle_id=vehicle_id).delete()
        if not deleted:
            return Response({"detail": "Not in wishlist."}, status=status.HTTP_404_NOT_FOUND)
        return Response(status=status.HTTP_204_NO_CONTENT)


class CartListCreateAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        items = CartItem.objects.filter(buyer=request.user).select_related(
            "vehicle", "vehicle__brand", "vehicle__car_model", "vehicle__variant"
        ).prefetch_related("vehicle__images")
        return Response(CartItemSerializer(items, many=True, context={"request": request}).data)

    def post(self, request):
        serializer = CartItemSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        vehicle = serializer.validated_data["vehicle"]
        item, created = CartItem.objects.get_or_create(buyer=request.user, vehicle=vehicle)
        return Response(
            {
                "created": created,
                "item": CartItemSerializer(item, context={"request": request}).data,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class CartDeleteAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, vehicle_id):
        deleted, _ = CartItem.objects.filter(buyer=request.user, vehicle_id=vehicle_id).delete()
        if not deleted:
            return Response({"detail": "Vehicle not in cart."}, status=status.HTTP_404_NOT_FOUND)
        return Response(status=status.HTTP_204_NO_CONTENT)


class SellerReviewListCreateAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, seller_id):
        seller = get_object_or_404(CustomUser, pk=seller_id)
        reviews = SellerReview.objects.filter(seller=seller).select_related("reviewer")
        agg = reviews.aggregate(average_rating=Avg("rating"), review_count=Count("id"))
        return Response(
            {
                "seller_id": seller.id,
                "seller_username": seller.username,
                "average_rating": round(agg["average_rating"], 2) if agg["average_rating"] else None,
                "review_count": agg["review_count"] or 0,
                "reviews": SellerReviewSerializer(reviews, many=True).data,
            }
        )

    def post(self, request, seller_id):
        seller = get_object_or_404(CustomUser, pk=seller_id)
        if seller == request.user:
            return Response({"detail": "You cannot review yourself."}, status=status.HTTP_400_BAD_REQUEST)

        serializer = SellerReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        review, _ = SellerReview.objects.update_or_create(
            reviewer=request.user,
            seller=seller,
            defaults={
                "vehicle": serializer.validated_data.get("vehicle"),
                "rating": serializer.validated_data["rating"],
                "comment": serializer.validated_data.get("comment", ""),
            },
        )
        return Response(SellerReviewSerializer(review).data, status=status.HTTP_201_CREATED)
