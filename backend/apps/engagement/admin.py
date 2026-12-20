from django.contrib import admin
from apps.engagement.models import CartItem, SellerReview, VehicleView, Wishlist

admin.site.register(Wishlist)
admin.site.register(CartItem)
admin.site.register(VehicleView)
admin.site.register(SellerReview)
