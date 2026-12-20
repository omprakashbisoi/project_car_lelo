"""Deal lifecycle APIs: Instant Buy, Negotiated Deal, Future Platform Fee hook, and Location Unlock."""

from decimal import Decimal
from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.chat.models import Notification
from apps.deals.models import Deal
from apps.deals.serializers import DealCreateSerializer, DealSerializer
from apps.vehicles.models import Vehicle


class DealListCreateAPIView(APIView):
    """List buyer/seller deals or initiate an Instant Buy / Negotiated deal."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        deals = (
            Deal.objects.filter(Q(buyer=request.user) | Q(seller=request.user))
            .select_related("vehicle", "vehicle__brand", "vehicle__car_model", "vehicle__car_location", "seller", "buyer")
        )
        return Response(DealSerializer(deals, many=True).data)

    def post(self, request):
        serializer = DealCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        vehicle = get_object_or_404(Vehicle, pk=serializer.validated_data["vehicle_id"], status=Vehicle.Status.ACTIVE)

        if vehicle.seller == request.user:
            return Response({"detail": "You cannot buy your own car."}, status=status.HTTP_400_BAD_REQUEST)

        offered = serializer.validated_data.get("offered_price") or vehicle.asking_price
        fee_enabled = bool(getattr(settings, "PLATFORM_FEE_ENABLED", False))

        deal = Deal.objects.create(
            vehicle=vehicle,
            buyer=request.user,
            seller=vehicle.seller,
            deal_type=serializer.validated_data["deal_type"],
            offered_price=offered,
            status=Deal.Status.REQUESTED,
            platform_fee_required=fee_enabled,
            buyer_fee_amount=Decimal(settings.PLATFORM_FEE_BUYER_INR) if fee_enabled else Decimal("0.00"),
            seller_fee_amount=Decimal(settings.PLATFORM_FEE_SELLER_INR) if fee_enabled else Decimal("0.00"),
        )

        Notification.objects.create(
            recipient=vehicle.seller,
            actor=request.user,
            vehicle=vehicle,
            notif_type=Notification.Type.DEAL_REQUEST,
            title=f"New {deal.deal_type} offer on {vehicle.brand.name} {vehicle.car_model.name}",
            message=f"{request.user.username} offered ₹{deal.offered_price}",
        )
        return Response(DealSerializer(deal).data, status=status.HTTP_201_CREATED)


class DealDetailAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, deal_id):
        deal = get_object_or_404(Deal, pk=deal_id)
        if request.user not in (deal.buyer, deal.seller):
            return Response({"detail": "Access denied."}, status=status.HTTP_403_FORBIDDEN)
        return Response(DealSerializer(deal).data)


class SellerAcceptDealAPIView(APIView):
    """
    Seller accepts the buyer's buy request.
    If PLATFORM_FEE_ENABLED is False (current phase), immediately unlocks Seller's exact
    contact and location. Otherwise transitions to PLATFORM_FEE_PENDING.
    """

    permission_classes = [IsAuthenticated]

    def post(self, request, deal_id):
        deal = get_object_or_404(Deal, pk=deal_id, seller=request.user)
        if deal.status != Deal.Status.REQUESTED:
            return Response({"detail": "Deal is not in REQUESTED state."}, status=status.HTTP_400_BAD_REQUEST)

        if deal.platform_fee_required:
            deal.status = Deal.Status.PLATFORM_FEE_PENDING
            deal.save(update_fields=["status"])
        else:
            deal.status = Deal.Status.UNLOCKED
            deal.seller_contact_unlocked = True
            deal.save(update_fields=["status", "seller_contact_unlocked"])
            Notification.objects.create(
                recipient=deal.buyer,
                actor=request.user,
                vehicle=deal.vehicle,
                notif_type=Notification.Type.DEAL_UNLOCKED,
                title="Deal accepted! Seller location unlocked",
                message="Seller accepted your offer. Exact location and contact details are now available.",
            )

        return Response(DealSerializer(deal).data)


class PlatformFeePaymentHookAPIView(APIView):
    """Future payment gateway hook: marks buyer or seller fee paid and unlocks details once both pay."""

    permission_classes = [IsAuthenticated]

    def post(self, request, deal_id):
        deal = get_object_or_404(Deal, pk=deal_id)
        if request.user not in (deal.buyer, deal.seller):
            return Response({"detail": "Access denied."}, status=status.HTTP_403_FORBIDDEN)
        if deal.status != Deal.Status.PLATFORM_FEE_PENDING:
            return Response({"detail": "Platform fee is not pending for this deal."}, status=status.HTTP_400_BAD_REQUEST)

        if request.user == deal.buyer:
            deal.buyer_fee_paid = True
        if request.user == deal.seller:
            deal.seller_fee_paid = True

        if deal.buyer_fee_paid and deal.seller_fee_paid:
            deal.status = Deal.Status.UNLOCKED
            deal.seller_contact_unlocked = True

        deal.save()
        return Response(DealSerializer(deal).data)


class CompleteDealAPIView(APIView):
    """Mark deal COMPLETED and atomically transition vehicle status to SOLD."""

    permission_classes = [IsAuthenticated]

    def post(self, request, deal_id):
        deal = get_object_or_404(Deal, pk=deal_id, seller=request.user)
        if deal.status not in (Deal.Status.UNLOCKED, Deal.Status.REQUESTED):
            return Response({"detail": "Deal cannot be completed from current state."}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            now = timezone.now()
            deal.status = Deal.Status.COMPLETED
            deal.seller_contact_unlocked = True
            deal.completed_at = now
            deal.save(update_fields=["status", "seller_contact_unlocked", "completed_at"])

            deal.vehicle.status = Vehicle.Status.SOLD
            deal.vehicle.sold_at = now
            deal.vehicle.save(update_fields=["status", "sold_at"])

        return Response(DealSerializer(deal).data)
