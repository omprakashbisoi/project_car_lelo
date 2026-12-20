"""Role-based and object-level DRF permissions for CarLelo V2."""

from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsSeller(BasePermission):
    """Allow access only to authenticated users with role == 'seller'."""

    message = "Seller role is required. Switch your role to seller in your profile."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == "seller"
        )


class IsBuyer(BasePermission):
    """Allow access only to authenticated users with role == 'buyer'."""

    message = "Buyer role is required."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == "buyer"
        )


class IsAdminRole(BasePermission):
    """Allow access only to manually-assigned admins or Django superusers."""

    message = "Administrator privileges required."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role == "admin" or request.user.is_staff or request.user.is_superuser)
        )


class IsVehicleOwner(BasePermission):
    """Object-level check ensuring only the listing seller can mutate their vehicle."""

    message = "You do not have permission to modify this vehicle."

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        seller = getattr(obj, "seller", None) or getattr(getattr(obj, "vehicle", None), "seller", None)
        return seller == request.user
