"""WebSocket consumer and JWT auth middleware for real-time negotiation chat."""

from urllib.parse import parse_qs

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.contrib.auth.models import AnonymousUser
from django.urls import re_path
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import CustomUser
from apps.chat.models import ChatRoom
from apps.chat.services import process_and_save_message


@database_sync_to_async
def _get_user_from_token(token_str: str):
    try:
        token = AccessToken(token_str)
        return CustomUser.objects.get(id=token["user_id"])
    except Exception:
        return AnonymousUser()


class JWTAuthMiddleware:
    def __init__(self, inner):
        self.inner = inner

    async def __call__(self, scope, receive, send):
        qs = parse_qs(scope.get("query_string", b"").decode())
        token_list = qs.get("token", [])
        scope["user"] = await _get_user_from_token(token_list[0]) if token_list else AnonymousUser()
        return await self.inner(scope, receive, send)


def JWTAuthMiddlewareStack(inner):
    return JWTAuthMiddleware(inner)


class ChatRoomConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        self.room_id = self.scope["url_route"]["kwargs"]["room_id"]
        self.group_name = f"chat_{self.room_id}"
        user = self.scope.get("user")

        if not user or not user.is_authenticated:
            await self.close(code=4001)
            return

        is_participant = await self._is_participant(self.room_id, user.id)
        if not is_participant:
            await self.close(code=4003)
            return

        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive_json(self, content):
        body = (content.get("body") or "").strip()
        if not body:
            return
        result = await self._save_msg(self.room_id, self.scope["user"].id, body)
        if result["blocked"]:
            await self.send_json(
                {
                    "type": "pii_blocked",
                    "code": "PII_BLOCKED",
                    "reasons": result["reasons"],
                }
            )
            return

        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "chat.message",
                "payload": result["message"],
            },
        )

    async def chat_message(self, event):
        await self.send_json({"type": "message", **event["payload"]})

    @database_sync_to_async
    def _is_participant(self, room_id, user_id):
        return ChatRoom.objects.filter(id=room_id).filter(buyer_id=user_id).exists() or ChatRoom.objects.filter(
            id=room_id, seller_id=user_id
        ).exists()

    @database_sync_to_async
    def _save_msg(self, room_id, user_id, body):
        room = ChatRoom.objects.get(id=room_id)
        sender = CustomUser.objects.get(id=user_id)
        msg, blocked, reasons = process_and_save_message(room, sender, body)
        if blocked:
            return {"blocked": True, "reasons": reasons}
        return {
            "blocked": False,
            "message": {
                "id": msg.id,
                "sender": sender.id,
                "sender_username": sender.username,
                "body": msg.body,
                "created_at": msg.created_at.isoformat(),
            },
        }
