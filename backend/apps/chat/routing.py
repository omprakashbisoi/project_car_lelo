from django.urls import re_path
from apps.chat.consumers import ChatRoomConsumer

websocket_urlpatterns = [
    re_path(r"^ws/chat/(?P<room_id>\d+)/$", ChatRoomConsumer.as_asgi()),
]
