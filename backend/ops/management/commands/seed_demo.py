"""Fill a new install with demo data so every screen has something to show.

Creates: the starter menu, two branches, restaurant settings, a manager login, a delivery
partner with riders, sample stock and three sample orders at different stages.

Run it once on a fresh database:  python manage.py seed_demo
"""

from decimal import Decimal

from django.contrib.auth.models import User
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction

from menu.models import MenuItem
from ops import services
from ops.models import (
    Branch,
    Order,
    OrderStatus,
    RestaurantSettings,
    Rider,
    StaffProfile,
    StockItem,
)

MANAGER_USERNAME = "manager"
MANAGER_PASSWORD = "Luxmor#2026"
PARTNER_USERNAME = "swiftriders"
PARTNER_PASSWORD = "Partner#2026"


class Command(BaseCommand):
    help = "Load demo data (menu, branches, a manager login, partner, riders, stock, orders)."

    @transaction.atomic
    def handle(self, *args, **options):
        call_command("seed_menu", verbosity=0)

        chennai, _ = Branch.objects.update_or_create(
            name="Chennai",
            defaults={"address": "Chennai, Tamil Nadu, India", "phone": "0000000000", "is_active": True},
        )
        Branch.objects.update_or_create(
            name="Bangalore",
            defaults={"address": "Bangalore, Karnataka, India", "phone": "0000000000", "is_active": True},
        )
        RestaurantSettings.load()

        manager, _ = User.objects.get_or_create(username=MANAGER_USERNAME)
        manager.is_staff = True
        manager.is_active = True
        manager.set_password(MANAGER_PASSWORD)
        manager.save()
        StaffProfile.objects.update_or_create(
            user=manager,
            defaults={"full_name": "Restaurant Manager", "mobile_number": "9876543210"},
        )

        if not User.objects.filter(username=PARTNER_USERNAME).exists():
            partner = services.create_partner({
                "company_name": "Swift Riders",
                "phone": "9876501234",
                "username": PARTNER_USERNAME,
                "password": PARTNER_PASSWORD,
                "vehicle_number": "",
                "branch": chennai,
            })
            Rider.objects.create(delivery_partner=partner, branch=chennai, name="Arun Kumar", phone="9876500001", vehicle_number="TN 22 AB 1001")
            Rider.objects.create(delivery_partner=partner, branch=chennai, name="Vignesh R", phone="9876500002", vehicle_number="TN 22 CD 2002")
            Rider.objects.create(delivery_partner=partner, branch=chennai, name="Karthik S", phone="9876500003", vehicle_number="TN 22 EF 3003")

        if not StockItem.objects.exists():
            StockItem.objects.bulk_create([
                StockItem(name="Basmati Rice", category="Grocery", quantity=Decimal("40"), min_stock=Decimal("10"), unit="kg"),
                StockItem(name="Full Cream Milk", category="Dairy", quantity=Decimal("4"), min_stock=Decimal("6"), unit="l"),
                StockItem(name="Paneer", category="Dairy", quantity=Decimal("0"), min_stock=Decimal("2"), unit="kg"),
                StockItem(name="Coffee Beans", category="Beverages", quantity=Decimal("12"), min_stock=Decimal("3"), unit="kg"),
            ])

        if not Order.objects.exists():
            items = list(MenuItem.objects.filter(is_active=True).order_by("display_order", "name")[:4])
            if len(items) >= 3:
                for number, stage in enumerate(["new", "preparing", "ready"], start=1):
                    order = services.create_order({
                        "platform_order_id": f"DEMO-{1000 + number}",
                        "customer_name": ["Meera Iyer", "Rahul Shah", "Anjali Nair"][number - 1],
                        "customer_phone": f"98765100{number:02d}",
                        "delivery_address": ["12, Gandhi Street", "45, Lake View Road", "7, Temple Road"][number - 1],
                        "branch": chennai,
                        "platform": "LUX_CAFE",
                        "total_amount": Decimal("0"),
                        "items": [
                            {"item_name": items[0].name, "quantity": 2, "unit_price": Decimal(items[0].base_price)},
                            {"item_name": items[1].name, "quantity": 1, "unit_price": Decimal(items[1].base_price)},
                        ],
                    })
                    total = sum(Decimal(i.unit_price) * i.quantity for i in order.items.all())
                    order.total_amount = total
                    order.save(update_fields=["total_amount"])
                    if stage in ("preparing", "ready"):
                        services.change_order_status(order.pk, OrderStatus.ORDER_ACCEPTED)
                        services.change_order_status(order.pk, OrderStatus.PREPARING)
                    if stage == "ready":
                        services.change_order_status(order.pk, OrderStatus.READY_FOR_PICKUP)

        self.stdout.write(self.style.SUCCESS("Demo data is ready."))
        self.stdout.write(f"  Manager sign-in:  {MANAGER_USERNAME} / {MANAGER_PASSWORD}")
        self.stdout.write(f"  Partner (no manager access): {PARTNER_USERNAME} / {PARTNER_PASSWORD}")
        self.stdout.write("  Change these passwords before using the system for real.")
