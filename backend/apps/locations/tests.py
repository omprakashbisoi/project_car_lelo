import pytest
from django.core.management import call_command
from rest_framework.test import APIClient

from apps.accounts.models import CustomUser
from apps.catalog.models import Brand, CarModel, CarVariant


@pytest.mark.django_db
class TestLocationsAndCascadingCatalog:
    def setup_method(self):
        self.client = APIClient()

    def test_auto_and_manual_location_and_cascading_catalog(self):
        call_command("seed_catalog")
        maruti = Brand.objects.get(name="Maruti Suzuki")

        # Cascading Brand -> Models -> Variants
        brands_res = self.client.get("/api/v1/catalog/brands/")
        assert brands_res.status_code == 200
        assert len(brands_res.data) >= 5

        models_res = self.client.get(f"/api/v1/catalog/brands/{maruti.id}/models/")
        assert models_res.status_code == 200
        model_names = [m["name"] for m in models_res.data]
        assert "Swift" in model_names

        swift = CarModel.objects.get(brand=maruti, name="Swift")
        variants_res = self.client.get(f"/api/v1/catalog/models/{swift.id}/variants/")
        assert variants_res.status_code == 200
        assert len(variants_res.data) >= 2

        dyn_res = self.client.get(f"/api/v1/catalog/filters/?brand_id={maruti.id}&model_id={swift.id}")
        assert dyn_res.status_code == 200
        assert len(dyn_res.data["models"]) >= 3
        assert len(dyn_res.data["variants"]) >= 2

        # User Auto-GPS location
        user = CustomUser.objects.create_user(
            username="loc_user",
            email="loc@example.com",
            phone="9000011111",
            password="StrongPass123!",
            first_name="Loc",
        )
        self.client.force_authenticate(user=user)
        auto_res = self.client.post(
            "/api/v1/locations/me/",
            {"mode": "auto", "latitude": 20.2961, "longitude": 85.8245, "city": "Bhubaneswar", "state": "Odisha"},
            format="json",
        )
        assert auto_res.status_code == 200
        assert auto_res.data["source"] == "gps"
        assert auto_res.data["city"] == "Bhubaneswar"
