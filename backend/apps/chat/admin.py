from django.contrib import admin
from apps.chat.models import ChatMessage, ChatRoom, Notification

admin.site.register(ChatRoom)
admin.site.register(ChatMessage)
admin.site.register(Notification)
