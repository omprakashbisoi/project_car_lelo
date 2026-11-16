from django import forms
from .models import CarDetail, ImageStore
from location.models import Location


class CarDetailForm(forms.ModelForm):
    class Meta:
        model = CarDetail
        exclude = ("seller", "car_location", "is_sold", "is_available", "sold_at")


class LocationForm(forms.ModelForm):
    class Meta:
        model = Location
        fields = ["city", "state", "pin", "address"]


class ImageUploadForm(forms.ModelForm):
    class Meta:
        model = ImageStore
        fields = ("car_image", "img_type",)

    def clean_car_image(self):
        car_image = self.cleaned_data.get("car_image")
        if car_image:
            if car_image.size > 5 * 1024 * 1024:
                raise forms.ValidationError("Image size must be under 5MB.")
        return car_image
