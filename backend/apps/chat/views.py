from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.chat.models import ChatMessage, ChatRoom, Notification
from apps.chat.serializers import ChatMessageSerializer, ChatRoomSerializer, NotificationSerializer
from apps.chat.services import process_and_save_message
from apps.vehicles.models import Vehicle


class ChatRoomListCreateAPIView(APIView):
    """List user's chat rooms or open a negotiation room on an ACTIVE vehicle."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        rooms = (
            ChatRoom.objects.filter(Q(buyer=request.user) | Q(seller=request.user))
            .select_related("vehicle", "vehicle__brand", "vehicle__car_model", "buyer", "seller")
        )
        return Response(ChatRoomSerializer(rooms, many=True).data)

    def post(self, request):
        vehicle_id = request.data.get("vehicle")
        vehicle = get_object_or_404(Vehicle, pk=vehicle_id, status=Vehicle.Status.ACTIVE)
        if vehicle.seller == request.user:
            return Response(
                {"detail": "You cannot start a buyer negotiation chat on your own car."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        room, created = ChatRoom.objects.get_or_create(
            vehicle=vehicle,
            buyer=request.user,
            defaults={"seller": vehicle.seller},
        )
        return Response(
            ChatRoomSerializer(room).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class ChatMessageListCreateAPIView(APIView):
    """List delivered messages in a room or send a new message (scanned by ML PII blocker)."""

    permission_classes = [IsAuthenticated]

    def _get_room(self, request, room_id):
        room = get_object_or_404(ChatRoom, pk=room_id)
        if request.user not in (room.buyer, room.seller):
            return None
        return room

    def get(self, request, room_id):
        room = self._get_room(request, room_id)
        if not room:
            return Response({"detail": "Not a participant in this chat room."}, status=status.HTTP_403_FORBIDDEN)

        messages = ChatMessage.objects.filter(room=room, is_blocked=False).select_related("sender")
        # Mark incoming messages as read
        messages.exclude(sender=request.user).filter(is_read=False).update(is_read=True)
        return Response(ChatMessageSerializer(messages, many=True).data)

    def post(self, request, room_id):
        room = self._get_room(request, room_id)
        if not room:
            return Response({"detail": "Not a participant in this chat room."}, status=status.HTTP_403_FORBIDDEN)

        body = (request.data.get("body") or "").strip()
        if not body:
            return Response({"body": "Message body cannot be empty."}, status=status.HTTP_400_BAD_REQUEST)

        msg, blocked, reasons = process_and_save_message(room, request.user, body)
        if blocked:
            return Response(
                {
                    "code": "PII_BLOCKED",
                    "detail": "Sharing phone numbers, emails, UPI IDs, or physical addresses in chat is blocked until the deal is confirmed.",
                    "reasons": reasons,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(ChatMessageSerializer(msg).data, status=status.HTTP_201_CREATED)


class NotificationListAPIView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = NotificationSerializer

    def get_queryset(self):
        return Notification.objects.filter(recipient=self.request.user)


class MarkNotificationsReadAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        updated = Notification.objects.filter(recipient=request.user, is_read=False).update(is_read=True)
        return Response({"marked_read": updated})
