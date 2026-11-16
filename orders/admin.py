from django.contrib import admin
from .models import Booking, Order


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'car', 'booking_date', 'booking_time', 'status', 'created_at')
    list_filter = ('status', 'booking_date')
    search_fields = ('user__username', 'car__brand', 'car__car_model', 'mobile')


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'car_name', 'car_price', 'seller_name', 'status', 'created_at')
    list_filter = ('status', 'created_at')
    search_fields = ('user__username', 'car_name', 'seller_name', 'payment_id')
