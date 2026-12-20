from io import BytesIO
from PIL import Image
import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from rest_framework.test import APIClient

from apps.accounts.models import CustomUser
from apps.catalog.models import Brand, CarModel, CarVariant
from apps.vehicles.models import Vehicle


def _dummy_image():
    buf = BytesIO()
    Image.new("RGB", (200, 200), color="blue").save(buf, format="PNG")
    buf.seek(0)
    return SimpleUploadedFile("car.png", buf.read(), content_type="image/png")


@pytest.mark.django_db
class TestMarketplaceVehiclesAnalyticsAndEngagement:
    def setup_method(self):
        call_command("seed_catalog")
        self.client = APIClient()
        self.seller = CustomUser.objects.create_user(
            username="seller_v",
            email="seller_v@example.com",
            phone="9811111111",
            password="StrongPass123!",
            first_name="Seller",
            role="seller",
        )
        self.buyer = CustomUser.objects.create_user(
            username="buyer_v",
            email="buyer_v@example.com",
            phone="9822222222",
            password="StrongPass123!",
            first_name="Buyer",
            role="buyer",
        )
        self.admin = CustomUser.objects.create_user(
            username="admin_v",
            email="admin_v@example.com",
            phone="9833333333",
            password="StrongPass123!",
            first_name="Admin",
            role="admin",
            is_staff=True,
        )
        self.brand = Brand.objects.get(name="Maruti Suzuki")
        self.model = CarModel.objects.get(brand=self.brand, name="Swift")
        self.variant = CarVariant.objects.filter(car_model=self.model).first()

    def test_full_listing_condition_check_admin_approval_nearby_and_analytics(self):
        # Buyer cannot create car
        self.client.force_authenticate(user=self.buyer)
        deny_res = self.client.post("/api/v1/cars/seller/", {}, format="json")
        assert deny_res.status_code == 403

        # Buyer cannot access seller dashboard
        dash_deny = self.client.get("/api/v1/analytics/seller/dashboard/")
        assert dash_deny.status_code == 403

        # Seller creates listing (in Bhubaneswar)
        self.client.force_authenticate(user=self.seller)
        create_res = self.client.post(
            "/api/v1/cars/seller/",
            {
                "brand": self.brand.id,
                "car_model": self.model.id,
                "variant": self.variant.id,
                "manufacturing_year": 2022,
                "registration_year": 2022,
                "asking_price": "520000.00",
                "fuel_type": "petrol",
                "transmission": "manual",
                "kilometers_driven": 25000,
                "ownership_count": 1,
                "registration_state": "Odisha",
                "city": "Bhubaneswar",
                "description": "Single owner well maintained.",
                "location": {
                    "mode": "auto",
                    "latitude": 20.2961,
                    "longitude": 85.8245,
                    "city": "Bhubaneswar",
                    "state": "Odisha",
                },
            },
            format="json",
        )
        assert create_res.status_code == 201
        car_id = create_res.data["id"]
        assert create_res.data["status"] == Vehicle.Status.DRAFT

        # Upload image
        img_res = self.client.post(
            f"/api/v1/cars/seller/{car_id}/images/",
            {"image": _dummy_image(), "img_type": "front", "is_primary": True},
            format="multipart",
        )
        assert img_res.status_code == 201

        # Seller submits condition check -> moves to PENDING_APPROVAL
        cond_res = self.client.post(
            f"/api/v1/cars/seller/{car_id}/condition-check/",
            {
                "engine_condition": "excellent",
                "exterior_condition": "good",
                "interior_condition": "good",
                "tyre_condition": "good",
                "has_accident_history": False,
                "service_history_available": True,
                "rc_verified": True,
                "insurance_valid": True,
            },
            format="json",
        )
        assert cond_res.status_code == 200
        assert cond_res.data["status"] == Vehicle.Status.PENDING_APPROVAL

        # Guest cannot see unapproved car
        self.client.force_authenticate(user=None)
        pub_before = self.client.get("/api/v1/cars/")
        assert pub_before.data["count"] == 0

        # Admin approves listing -> ACTIVE
        self.client.force_authenticate(user=self.admin)
        pend_res = self.client.get("/api/v1/cars/admin/pending/")
        assert pend_res.status_code == 200
        assert pend_res.data["count"] == 1

        app_res = self.client.post(f"/api/v1/cars/admin/{car_id}/approve/")
        assert app_res.status_code == 200
        assert app_res.data["status"] == Vehicle.Status.ACTIVE

        # Guest nearby search in Delhi (far away -> has_nearby_cars=False + popup_message + nearest results!)
        self.client.force_authenticate(user=None)
        far_res = self.client.get("/api/v1/cars/nearby/?lat=28.6139&lon=77.2090&radius_km=50")
        assert far_res.status_code == 200
        assert far_res.data["has_nearby_cars"] is False
        assert "No cars available in your local area" in far_res.data["popup_message"]
        assert far_res.data["count"] == 1

        # Guest nearby search in Bhubaneswar (within radius -> has_nearby_cars=True)
        near_res = self.client.get("/api/v1/cars/nearby/?lat=20.3000&lon=85.8200&radius_km=50")
        assert near_res.status_code == 200
        assert near_res.data["has_nearby_cars"] is True
        assert near_res.data["popup_message"] is None

        # Guest blocked from full detail (401 -> prompt login)
        guest_detail = self.client.get(f"/api/v1/cars/{car_id}/")
        assert guest_detail.status_code == 401

        # Registered buyer views detail (records VehicleView), wishlists, adds to cart, and rates seller
        self.client.force_authenticate(user=self.buyer)
        detail = self.client.get(f"/api/v1/cars/{car_id}/")
        assert detail.status_code == 200
        assert "price_rating" in detail.data
        assert "condition_report" in detail.data
        assert "seller_info" in detail.data

        w_res = self.client.post(f"/api/v1/engagement/wishlist/{car_id}/")
        assert w_res.status_code == 201

        c_res = self.client.post("/api/v1/engagement/cart/", {"vehicle": car_id}, format="json")
        assert c_res.status_code == 201

        r_res = self.client.post(
            f"/api/v1/engagement/sellers/{self.seller.id}/reviews/",
            {"vehicle": car_id, "rating": 5, "comment": "Honest seller!"},
            format="json",
        )
        assert r_res.status_code == 201

        # Seller dashboard checks aggregated interest (no buyer identity leaked!)
        self.client.force_authenticate(user=self.seller)
        dash = self.client.get("/api/v1/analytics/seller/dashboard/")
        assert dash.status_code == 200
        v_stat = dash.data["vehicles"][0]
        assert v_stat["views_count"] == 1
        assert v_stat["wishlist_count"] == 1
        assert v_stat["cart_count"] == 1
        assert v_stat["viewer_interest_rate_pct"] > 0
        assert "buyer_v" not in str(dash.data)

        # Admin analytics overview works for admin and is denied for buyer
        self.client.force_authenticate(user=self.buyer)
        assert self.client.get("/api/v1/analytics/admin/overview/").status_code == 403

        self.client.force_authenticate(user=self.admin)
        admin_ov = self.client.get("/api/v1/analytics/admin/overview/")
        assert admin_ov.status_code == 200
        assert admin_ov.data["vehicles"]["active"] == 1

    def test_admin_rejection_keeps_car_off_showcase(self):
        self.client.force_authenticate(user=self.seller)
        c_res = self.client.post(
            "/api/v1/cars/seller/",
            {
                "brand": self.brand.id,
                "car_model": self.model.id,
                "variant": self.variant.id,
                "manufacturing_year": 2020,
                "registration_year": 2020,
                "asking_price": "450000.00",
                "fuel_type": "petrol",
                "transmission": "manual",
                "kilometers_driven": 40000,
                "city": "Cuttack",
                "registration_state": "Odisha",
            },
            format="json",
        )
        car_id = c_res.data["id"]
        self.client.post(
            f"/api/v1/cars/seller/{car_id}/condition-check/",
            {"engine_condition": "fair", "has_accident_history": True},
            format="json",
        )

        self.client.force_authenticate(user=self.admin)
        rej = self.client.post(
            f"/api/v1/cars/admin/{car_id}/reject/",
            {"reason": "Missing exterior photos and unclear accident notes."},
            format="json",
        )
        assert rej.status_code == 200
        assert rej.data["status"] == Vehicle.Status.REJECTED

        self.client.force_authenticate(user=None)
        assert self.client.get("/api/v1/cars/").data["count"] == 0
