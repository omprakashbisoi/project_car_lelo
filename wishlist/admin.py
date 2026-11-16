from django.contrib import admin
from .models import Wishlist


@admin.register(Wishlist)
class WishlistAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'car', 'created_at')
    search_fields = ('user__username', 'car__brand', 'car__car_model')
    list_filter = ('created_at',)
