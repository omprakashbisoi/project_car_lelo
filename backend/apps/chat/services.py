"""Shared chat message creation service used by both REST views and WebSocket consumer."""

from apps.chat.ml_guard import scan_message_for_pii
from apps.chat.models import ChatMessage, ChatRoom, Notification
from apps.deals.models import Deal


def is_room_deal_unlocked(room: ChatRoom) -> bool:
    """Return True if a Deal between this buyer and seller for this vehicle has unlocked contact/location."""
    return Deal.objects.filter(
        vehicle=room.vehicle,
        buyer=room.buyer,
        seller_contact_unlocked=True,
    ).exists()


def process_and_save_message(room: ChatRoom, sender, body: str) -> tuple[ChatMessage, bool, list[str]]:
    """
    Validate message through ML PII Guardrail.
    Blocked messages are logged with is_blocked=True and NEVER delivered to the recipient.
    """
    unlocked = is_room_deal_unlocked(room)
    guard = scan_message_for_pii(body, is_deal_unlocked=unlocked)

    if guard.is_blocked:
        blocked_msg = ChatMessage.objects.create(
            room=room,
            sender=sender,
            body=body,
            is_blocked=True,
            block_reason="; ".join(guard.reasons)[:255],
        )
        return blocked_msg, True, guard.reasons

    msg = ChatMessage.objects.create(room=room, sender=sender, body=body, is_blocked=False)
    room.save(update_fields=["updated_at"])

    recipient = room.seller if sender == room.buyer else room.buyer
    Notification.objects.create(
        recipient=recipient,
        actor=sender,
        vehicle=room.vehicle,
        notif_type=Notification.Type.NEW_MESSAGE,
        title=f"New message from {sender.username}",
        message=body[:120],
    )
    return msg, False, []
