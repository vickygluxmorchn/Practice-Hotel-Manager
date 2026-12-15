"""Load the starter menu from menu/data/menu_seed.json. Safe to run again: existing items are updated."""

import json
from decimal import Decimal
from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import transaction

from menu.models import Category, MenuItem

SEED_FILE = Path(__file__).resolve().parents[2] / "data" / "menu_seed.json"


class Command(BaseCommand):
    help = "Load the starter menu into the database."

    def handle(self, *args, **options):
        data = json.loads(SEED_FILE.read_text(encoding="utf-8"))
        with transaction.atomic():
            categories = {}
            for index, row in enumerate(data["categories"]):
                category, _ = Category.objects.update_or_create(
                    name=row["name"],
                    defaults={"display_order": row.get("display_order", index), "is_active": True},
                )
                categories[row["name"]] = category
            for index, row in enumerate(data["items"]):
                category = categories.get(row["category"]) or Category.objects.get_or_create(
                    name=row["category"], defaults={"display_order": 99}
                )[0]
                categories[row["category"]] = category
                MenuItem.objects.update_or_create(
                    category=category,
                    name=row["name"],
                    defaults={
                        "description": row.get("description", ""),
                        "emoji": row.get("emoji", ""),
                        "base_price": Decimal(str(row["base_price"])),
                        "is_veg": bool(row.get("is_veg", True)),
                        "display_order": row.get("display_order", index),
                        "is_active": True,
                        "is_available": True,
                    },
                )
        self.stdout.write(self.style.SUCCESS(
            f"Menu ready: {Category.objects.count()} categories, {MenuItem.objects.count()} items."
        ))
