from django.urls import path
from apps.chat.views import (
    ChatMessageListCreateAPIView,
    ChatRoomListCreateAPIView,
    MarkNotificationsReadAPIView,
    NotificationListAPIView,
)

urlpatterns = [
    path("rooms/", ChatRoomListCreateAPIView.as_view(), name="chat-rooms"),
    path("rooms/<int:room_id>/messages/", ChatMessageListCreateAPIView.as_view(), name="chat-messages"),
    path("notifications/", NotificationListAPIView.as_view(), name="notifications-list"),
    path("notifications/mark-read/", MarkNotificationsReadAPIView.as_view(), name="notifications-mark-read"),
]
