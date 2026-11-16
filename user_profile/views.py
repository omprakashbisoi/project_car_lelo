from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth.decorators import login_required
from django.contrib.auth import logout
from django.contrib import messages
from location.models import Location
from location.utils import get_lat_lon
from .forms import ProfileUpdateForm, LocationUpdateForm
from orders.models import Order
from accounts.models import CustomUser


@login_required
def profile_view(request):
    profile = request.user
    orders = Order.objects.filter(user=request.user)

    if not profile.location:
        location = Location.objects.create()
        profile.location = location
        profile.save()
    else:
        location = profile.location

    if request.method == "POST" and "upload_image" in request.POST:
        profile_form = ProfileUpdateForm(
            {"phone": profile.phone},
            request.FILES,
            instance=profile,
        )
        location_form = LocationUpdateForm(instance=location)

        if profile_form.is_valid():
            profile_form.save()
            return redirect("profile")

    elif request.method == "POST":
        profile_form = ProfileUpdateForm(request.POST, request.FILES, instance=profile)
        location_form = LocationUpdateForm(request.POST, instance=location)

        if profile_form.is_valid() and location_form.is_valid():
            location = location_form.save(commit=False)

            lat, lon = get_lat_lon(location.city, location.state, location.pin)
            if lat and lon:
                location.latitude = lat
                location.longitude = lon

            location.save()

            profile = profile_form.save(commit=False)
            profile.location = location
            profile.save()

            return redirect("profile")

    else:
        profile_form = ProfileUpdateForm(instance=profile)
        location_form = LocationUpdateForm(instance=location)

    return render(request, "user_profile/profile_view.html", {
        "profile_form": profile_form,
        "profile": profile,
        "location_form": location_form,
        "location": location,
        "orders": orders,
    })

@login_required
def delete_profile(request):
    user = request.user
    if request.method == "POST":
        logout(request)
        user.delete()
        messages.success(request, "Your account has been deleted successfully.")
        return redirect('buyer')
    return redirect('profile')

