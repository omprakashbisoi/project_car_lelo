from django.shortcuts import render
from django.contrib.auth.decorators import login_required
from .models import Order, Booking


@login_required
def orders_view(request):
    orders = Order.objects.filter(user=request.user).select_related('car').order_by('-created_at')
    bookings = Booking.objects.filter(user=request.user).select_related('car').order_by('-created_at')
    return render(request, 'orders/orders_page.html', {
        'orders': orders,
        'bookings': bookings,
    })
