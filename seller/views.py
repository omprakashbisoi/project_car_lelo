from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.db.models import F
from django.db.models.functions import ACos, Cos, Sin, Radians
from django.http import JsonResponse

from .forms import CarDetailForm, ImageUploadForm, LocationForm
from .models import (
    CarDetail,
    ImageStore,
    BRAND_CHOICES,
    FUEL_CHOICES,
    KILOMETER_CHOICES,
    STATE_CHOICES,
    YEAR_CHOICES,
)
from location.utils import get_lat_lon


@login_required
def sell_car_api_flow(request):
    """Render the sell car API flow page with necessary choices"""
    context = {
        'brand_choices': BRAND_CHOICES,
        'year_choices': YEAR_CHOICES,
        'fuel_choices': FUEL_CHOICES,
        'kilometer_choices': KILOMETER_CHOICES,
        'state_choices': STATE_CHOICES,
    }
    return render(request, 'seller/sell_car_api_flow.html', context)


@login_required
def car_details(request):
    if request.method == "POST":
        car_form = CarDetailForm(request.POST)
        location_form = LocationForm(request.POST)
        if car_form.is_valid() and location_form.is_valid():
            try:
                # ---- LOCATION ----
                location = location_form.save(commit=False)

                # Validate input
                if location.city and location.state and location.pin:
                    lat, lng = get_lat_lon(
                        location.city,
                        location.state,
                        location.pin
                    )

                    # Safe assignment
                    if lat and lng:
                        location.latitude = lat
                        location.longitude = lng

                location.save()

                # ---- CAR ----
                car = car_form.save(commit=False)
                car.seller = request.user
                car.car_location = location
                car.save()

                if request.user.role != 'seller':
                    request.user.role = 'seller'
                    request.user.save(update_fields=['role'])

                messages.success(request, "Car added successfully")
                return redirect('image_upload', car_id=car.id)

            except Exception as e:
                messages.error(request, "Something went wrong. Try again.")

    else:
        car_form = CarDetailForm()
        location_form = LocationForm()

    context = {
        'car_form': car_form,
        'location_form': location_form,
    }

    return render(request, 'seller/car_detail.html', context)


@login_required
def dashboard(request):
    user = request.user
    cars = CarDetail.objects.filter(seller=user)
    car_count = cars.count()
    sold_car_count = cars.filter(is_sold=True).count()
    context = {
        'car_count': car_count,
        'sold_car_count': sold_car_count,
    }
    return render(request, 'seller/dashboard/dashboard.html', context)


@login_required
def sold_car_view(request):
    user = request.user
    cars = CarDetail.objects.filter(seller=user, is_sold=True).order_by('-id')
    context = {
        'cars': cars,
    }
    return render(request, 'seller/dashboard/slod_car_view.html', context)


@login_required
def detail_view(request):
    cars = CarDetail.objects.filter(seller=request.user, is_sold=False).order_by('-id')
    context = {
        'cars': cars,
    }
    return render(request, 'seller/dashboard/car_detail_view.html', context)


@login_required
def toggle_car_avalibility(request, car_id):
    if request.method == "POST":
        car = get_object_or_404(CarDetail, id=car_id, seller=request.user)

        car.is_available = not car.is_available
        car.save(update_fields=['is_available'])

        return JsonResponse({
            'success': True,
            'is_available': car.is_available,
        })

    return JsonResponse({'success': False})


@login_required
def edit_car(request, car_id):
    car = get_object_or_404(CarDetail, pk=car_id)

    if car.seller != request.user:
        messages.error(request, "You are not allowed to edit this car")
        return redirect('buyer')

    location = car.car_location
    if request.method == "POST":
        car_form = CarDetailForm(request.POST, request.FILES, instance=car)
        location_form = LocationForm(request.POST, instance=location)
        if car_form.is_valid() and location_form.is_valid():
            loc = location_form.save(commit=False)
            if loc.city and loc.state and loc.pin:
                lat, lng = get_lat_lon(loc.city, loc.state, loc.pin)
                if lat and lng:
                    loc.latitude = lat
                    loc.longitude = lng
            loc.save()

            c = car_form.save(commit=False)
            c.car_location = loc
            c.save()
            messages.success(request, "Car updated successfully")
            return redirect('detail_view')
    else:
        car_form = CarDetailForm(instance=car)
        location_form = LocationForm(instance=location)

    context = {
        'car': car,
        'car_form': car_form,
        'location_form': location_form,
    }
    return render(request, 'seller/dashboard/edit_car_details.html', context)


@login_required
def delete_car(request, car_id):
    car = get_object_or_404(CarDetail, pk=car_id)

    if car.seller != request.user:
        messages.error(request, "You are not allowed to delete this car")
        return redirect('detail_view')

    ImageStore.objects.filter(car=car).delete()
    car.delete()
    messages.success(request, "Car deleted successfully")

    return redirect('detail_view')


@login_required
def image_upload(request, car_id):
    car = get_object_or_404(CarDetail, id=car_id, seller=request.user)

    if request.method == "POST":
        form = ImageUploadForm(request.POST, request.FILES)

        if form.is_valid():
            img_type = form.cleaned_data.get("img_type")

            exist_img = ImageStore.objects.filter(
                car=car,
                img_type=img_type
            ).first()

            if exist_img:
                if exist_img.car_image:
                    exist_img.car_image.delete(save=False)
                exist_img.delete()

            image_obj = form.save(commit=False)
            image_obj.car = car
            image_obj.save()

            messages.success(request, "Image uploaded successfully")
            return redirect("uploded_image_view")

    else:
        form = ImageUploadForm()

    context = {
        "form": form,
        "car": car,
        "images": car.images.all(),
    }
    return render(request, "seller/image_upload.html", context)


@login_required
def uploded_image_view(request):
    cars = CarDetail.objects.filter(seller=request.user).prefetch_related("images")
    context = {
        'cars': cars,
    }
    return render(request, 'seller/dashboard/image_uploaded_view.html', context)


@login_required
def uploaded_image_edit(request, image_id):
    image = get_object_or_404(ImageStore, pk=image_id)

    if image.car.seller != request.user:
        messages.error(request, "You are not allowed to edit this image")
        return redirect('buyer')

    if request.method == "POST":
        form = ImageUploadForm(request.POST, request.FILES, instance=image)
        if form.is_valid():
            form.save()
            messages.success(request, "Image updated successfully")
            return redirect('uploded_image_view')

    else:
        form = ImageUploadForm(instance=image)

    context = {
        "form": form,
        "image": image
    }
    return render(request, 'seller/dashboard/image_edit.html', context)


@login_required
def uploaded_image_delete(request, image_id):
    image = get_object_or_404(ImageStore, pk=image_id)

    if image.car.seller != request.user:
        messages.error(request, "You are not allowed to delete this image")
        return redirect('buyer')

    if request.method == "POST":
        if image.car_image:
            image.car_image.delete(save=False)
        image.delete()
        messages.success(request, "Image deleted successfully")

    return redirect("uploded_image_view")


@login_required
def nearby_cars(request):
    user = request.user
    location = user.location

    if not location or not location.latitude or not location.longitude:
        messages.warning(request, "Please update your location in your profile to see nearby cars.")
        return render(request, "seller/nearby_cars.html", {"cars": [], "location_missing": True})

    user_lat = location.latitude
    user_lon = location.longitude

    cars = CarDetail.objects.filter(
        car_location__latitude__isnull=False,
        car_location__longitude__isnull=False,
        is_available=True,
        is_sold=False
    ).annotate(
        distance=6371 * ACos(
            Cos(Radians(user_lat)) *
            Cos(Radians(F('car_location__latitude'))) *
            Cos(Radians(F('car_location__longitude')) - Radians(user_lon)) +
            Sin(Radians(user_lat)) *
            Sin(Radians(F('car_location__latitude')))
        )
    ).order_by('distance')

    return render(request, "seller/nearby_cars.html", {"cars": cars})
