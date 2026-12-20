import pytest
from django.core.management import call_command
from django.test import override_settings
from rest_framework.test import APIClient

from apps.accounts.models import CustomUser
from apps.catalog.models import Brand, CarModel
from apps.chat.ml_guard import scan_message_for_pii
from apps.vehicles.models import Vehicle


@pytest.mark.django_db
class TestChatMLGuardAndDealsFlow:
    def setup_method(self):
        call_command("seed_catalog")
        self.client = APIClient()
        self.seller = CustomUser.objects.create_user(
            username="chat_seller",
            email="cseller@example.com",
            phone="9711111111",
            password="StrongPass123!",
            first_name="ChatSeller",
            role="seller",
        )
        self.buyer = CustomUser.objects.create_user(
            username="chat_buyer",
            email="cbuyer@example.com",
            phone="9722222222",
            password="StrongPass123!",
            first_name="ChatBuyer",
            role="buyer",
        )
        brand = Brand.objects.get(name="Hyundai")
        model = CarModel.objects.get(brand=brand, name="Creta")
        from apps.locations.models import Location

        loc = Location.objects.create(
            location_type="car",
            source="manual",
            city="Pune",
            state="Maharashtra",
            pin="411001",
            address="Flat 101, MG Road",
            latitude=18.5204,
            longitude=73.8567,
        )
        self.vehicle = Vehicle.objects.create(
            seller=self.seller,
            brand=brand,
            car_model=model,
            manufacturing_year=2023,
            registration_year=2023,
            asking_price="1450000.00",
            fuel_type="diesel",
            transmission="manual",
            kilometers_driven=18000,
            city="Pune",
            registration_state="Maharashtra",
            car_location=loc,
            status=Vehicle.Status.ACTIVE,
        )

    def test_ml_guard_unit_cases(self):
        assert scan_message_for_pii("Call me at 9876543210").is_blocked is True
        assert scan_message_for_pii("My num is nine eight seven six five four three two one zero").is_blocked is True
        assert scan_message_for_pii("Reach me at john.doe@gmail.com").is_blocked is True
        assert scan_message_for_pii("Send advance to rahul@okicici").is_blocked is True
        assert scan_message_for_pii("Come to House no 24 Sector 5 near Metro").is_blocked is True
        assert scan_message_for_pii("Is the service book complete? Can we agree on 14 lakhs?").is_blocked is False

    def test_negotiation_chat_pii_block_then_deal_unlock(self):
        self.client.force_authenticate(user=self.buyer)
        room_res = self.client.post("/api/v1/chat/rooms/", {"vehicle": self.vehicle.id}, format="json")
        assert room_res.status_code == 201
        room_id = room_res.data["id"]

        # Safe negotiation message passes
        ok_msg = self.client.post(
            f"/api/v1/chat/rooms/{room_id}/messages/",
            {"body": "Hi, is the price negotiable to 14,00,000?"},
            format="json",
        )
        assert ok_msg.status_code == 201

        # Contact leak blocked by ML guard
        bad_msg = self.client.post(
            f"/api/v1/chat/rooms/{room_id}/messages/",
            {"body": "Call me on 9876543210 or email buyer@gmail.com"},
            format="json",
        )
        assert bad_msg.status_code == 400
        assert bad_msg.data["code"] == "PII_BLOCKED"

        # Non-participant cannot read messages in this room
        outsider = CustomUser.objects.create_user(
            username="outsider",
            email="out@example.com",
            phone="9733333333",
            password="StrongPass123!",
            first_name="Out",
        )
        self.client.force_authenticate(user=outsider)
        assert self.client.get(f"/api/v1/chat/rooms/{room_id}/messages/").status_code == 403

        # Buyer initiates Deal (Instant Buy / Negotiated)
        self.client.force_authenticate(user=self.buyer)
        deal_res = self.client.post(
            "/api/v1/deals/",
            {"vehicle_id": self.vehicle.id, "deal_type": "NEGOTIATED", "offered_price": "1400000.00"},
            format="json",
        )
        assert deal_res.status_code == 201
        deal_id = deal_res.data["id"]
        # Seller details hidden before accept
        assert deal_res.data["unlocked_seller_details"] is None

        # Seller accepts deal -> PLATFORM_FEE_ENABLED=False -> immediately unlocked!
        self.client.force_authenticate(user=self.seller)
        acc_res = self.client.post(f"/api/v1/deals/{deal_id}/accept/")
        assert acc_res.status_code == 200
        assert acc_res.data["status"] == "UNLOCKED"
        assert acc_res.data["seller_contact_unlocked"] is True
        assert acc_res.data["unlocked_seller_details"]["phone"] == "9711111111"
        assert acc_res.data["unlocked_seller_details"]["car_location"]["address"] == "Flat 101, MG Road"

        # After deal unlock, chat allows sharing contact/address for pickup coordination
        unlocked_msg = self.client.post(
            f"/api/v1/chat/rooms/{room_id}/messages/",
            {"body": "Meet me at Flat 101, MG Road, Pune. Call 9711111111."},
            format="json",
        )
        assert unlocked_msg.status_code == 201

        # Complete deal -> marks vehicle SOLD
        comp_res = self.client.post(f"/api/v1/deals/{deal_id}/complete/")
        assert comp_res.status_code == 200
        assert comp_res.data["status"] == "COMPLETED"
        self.vehicle.refresh_from_db()
        assert self.vehicle.status == Vehicle.Status.SOLD

    @override_settings(PLATFORM_FEE_ENABLED=True)
    def test_future_platform_fee_hook_requires_both_parties(self):
        self.client.force_authenticate(user=self.buyer)
        deal_res = self.client.post(
            "/api/v1/deals/",
            {"vehicle_id": self.vehicle.id, "deal_type": "INSTANT_BUY"},
            format="json",
        )
        deal_id = deal_res.data["id"]

        self.client.force_authenticate(user=self.seller)
        acc_res = self.client.post(f"/api/v1/deals/{deal_id}/accept/")
        assert acc_res.data["status"] == "PLATFORM_FEE_PENDING"
        assert acc_res.data["seller_contact_unlocked"] is False

        # Buyer pays fee -> still waiting for seller
        self.client.force_authenticate(user=self.buyer)
        b_pay = self.client.post(f"/api/v1/deals/{deal_id}/pay-platform-fee/")
        assert b_pay.data["status"] == "PLATFORM_FEE_PENDING"

        # Seller pays fee -> UNLOCKED!
        self.client.force_authenticate(user=self.seller)
        s_pay = self.client.post(f"/api/v1/deals/{deal_id}/pay-platform-fee/")
        assert s_pay.data["status"] == "UNLOCKED"
        assert s_pay.data["seller_contact_unlocked"] is True

    def test_health_and_openapi_docs_endpoints(self):
        assert self.client.get("/health/").status_code == 200
        assert self.client.get("/api/v1/schema/").status_code == 200
        assert self.client.get("/api/v1/docs/").status_code == 200
