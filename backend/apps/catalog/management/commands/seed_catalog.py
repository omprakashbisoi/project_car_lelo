"""Management command to seed popular Indian car brands, models, and variants."""

from django.core.management.base import BaseCommand
from apps.catalog.models import Brand, CarModel, CarVariant


SEED_DATA = {
    "Maruti Suzuki": [
        ("Swift", "Hatchback", [("VXI", "petrol", "manual", 720000), ("ZXI+", "petrol", "automatic", 920000)]),
        ("Baleno", "Hatchback", [("Delta", "petrol", "manual", 760000), ("Alpha", "petrol", "automatic", 980000)]),
        ("Brezza", "SUV", [("VXI", "petrol", "manual", 980000), ("ZXI+", "petrol", "automatic", 1380000)]),
    ],
    "Hyundai": [
        ("i20", "Hatchback", [("Sportz", "petrol", "manual", 840000), ("Asta", "petrol", "automatic", 1120000)]),
        ("Creta", "SUV", [("SX", "diesel", "manual", 1600000), ("SX(O)", "petrol", "automatic", 1950000)]),
    ],
    "Tata Motors": [
        ("Nexon", "SUV", [("Creative", "petrol", "manual", 1100000), ("Fearless", "electric", "automatic", 1650000)]),
        ("Punch", "SUV", [("Adventure", "petrol", "manual", 720000), ("Accomplished", "cng", "manual", 890000)]),
    ],
    "Mahindra": [
        ("XUV700", "SUV", [("AX5", "diesel", "manual", 1950000), ("AX7L", "diesel", "automatic", 2500000)]),
        ("Scorpio-N", "SUV", [("Z6", "diesel", "manual", 1750000), ("Z8L", "diesel", "automatic", 2300000)]),
    ],
    "Honda": [
        ("City", "Sedan", [("V", "petrol", "manual", 1300000), ("ZX", "hybrid", "automatic", 1900000)]),
    ],
}


class Command(BaseCommand):
    help = "Seed cascading CarLelo Brand -> CarModel -> CarVariant catalog."

    def handle(self, *args, **options):
        for brand_name, models_list in SEED_DATA.items():
            brand, _ = Brand.objects.get_or_create(name=brand_name)
            for model_name, body_type, variants in models_list:
                car_model, _ = CarModel.objects.get_or_create(
                    brand=brand, name=model_name, defaults={"body_type": body_type}
                )
                for var_name, fuel, trans, price in variants:
                    CarVariant.objects.get_or_create(
                        car_model=car_model,
                        name=var_name,
                        fuel_type=fuel,
                        transmission=trans,
                        defaults={"base_ex_showroom_price": price},
                    )
        self.stdout.write(self.style.SUCCESS("Seeded CarLelo cascading catalog successfully."))
