"""Input validation (DRF serializers) and output shapes for the manager UI.

Output is written by hand because the UI expects a specific mix: orders, partners, riders and
stock use snake_case, while staff and settings use camelCase. Keep these in step with the frontend.
"""

import re
from decimal import Decimal

from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import Branch, DeliveryPartner, Order, OrderStatus, Rider, StockItem

USERNAME_RE = re.compile(r"^[\w.-]{3,150}$")
DIGITS_RE = re.compile(r"^\d{10,15}$")
OTP_RE = re.compile(r"^\d{6}$")
STOCK_CATEGORIES = ["Grocery", "Beverages", "Dairy", "Bakery", "Vegetables", "Meat", "Other"]
CURRENCIES = ["INR", "USD", "EUR"]
THEMES = ["dark", "light"]


def _iso(value):
    return value.isoformat() if value else None


def _money(value):
    return f"{Decimal(value):.2f}"


# ---------------------------------------------------------------- sign-in

class StaffTokenSerializer(TokenObtainPairSerializer):
    """Sign-in for staff only. Partner and rider accounts are refused with the same message."""

    def validate(self, attrs):
        data = super().validate(attrs)
        if not self.user.is_staff:
            raise AuthenticationFailed("Invalid username or password.")
        return data


# ---------------------------------------------------------------- input

class OrderItemIn(serializers.Serializer):
    item_name = serializers.CharField(max_length=150)
    quantity = serializers.IntegerField(min_value=1, max_value=100)
    unit_price = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal("0"))


class OrderCreateIn(serializers.Serializer):
    platform_order_id = serializers.CharField(max_length=60, required=False, allow_blank=True, allow_null=True)
    customer_name = serializers.CharField(max_length=150)
    customer_phone = serializers.CharField(max_length=20)
    delivery_address = serializers.CharField(max_length=255)
    branch = serializers.PrimaryKeyRelatedField(queryset=Branch.objects.filter(is_active=True))
    platform = serializers.ChoiceField(choices=Order.Platform.choices, default=Order.Platform.LUX_CAFE)
    total_amount = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal("0"))
    items = OrderItemIn(many=True, allow_empty=False)

    def validate(self, data):
        expected = sum(
            (Decimal(i["unit_price"]) * i["quantity"] for i in data["items"]), Decimal("0")
        ).quantize(Decimal("0.01"))
        if abs(expected - data["total_amount"]) > Decimal("0.01"):
            raise serializers.ValidationError(
                f"The total ({_money(data['total_amount'])}) does not match the items ({_money(expected)})."
            )
        ref = (data.get("platform_order_id") or "").strip() or None
        if ref and Order.objects.filter(platform_order_id=ref).exists():
            raise serializers.ValidationError("An order with this platform order ID already exists.")
        data["platform_order_id"] = ref
        return data


class StockIn(serializers.Serializer):
    name = serializers.CharField(max_length=120)
    category = serializers.ChoiceField(choices=STOCK_CATEGORIES)
    quantity = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal("0"))
    min_stock = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal("0"))
    unit = serializers.CharField(max_length=20)

    def validate_name(self, value):
        name = " ".join(value.split())
        clash = StockItem.objects.filter(name__iexact=name)
        if self.instance is not None:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError("A stock item with this name already exists.")
        return name


class PartnerCreateIn(serializers.Serializer):
    company_name = serializers.CharField(max_length=200)
    phone = serializers.CharField(max_length=20)
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(min_length=8, max_length=128, write_only=True)
    vehicle_number = serializers.CharField(max_length=20, required=False, allow_blank=True)
    branch_id = serializers.PrimaryKeyRelatedField(
        queryset=Branch.objects.all(), required=False, allow_null=True
    )

    def validate_phone(self, value):
        digits = re.sub(r"\D", "", value)
        if not DIGITS_RE.match(digits):
            raise serializers.ValidationError("Enter a valid mobile number (10 to 15 digits).")
        return digits

    def validate_username(self, value):
        if not USERNAME_RE.match(value):
            raise serializers.ValidationError(
                "Username needs 3 or more letters, numbers, dots, dashes or underscores."
            )
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("This username is already taken.")
        return value

    def validate(self, data):
        validate_password(data["password"])
        data["branch"] = data.pop("branch_id", None)
        return data


class RiderIn(serializers.Serializer):
    delivery_partner = serializers.PrimaryKeyRelatedField(queryset=DeliveryPartner.objects.filter(is_active=True))
    branch = serializers.PrimaryKeyRelatedField(queryset=Branch.objects.all())
    name = serializers.CharField(max_length=100)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    vehicle_number = serializers.CharField(max_length=20, required=False, allow_blank=True)


class AssignIn(serializers.Serializer):
    order_id = serializers.IntegerField()
    rider_id = serializers.IntegerField(required=False, allow_null=True)
    auto_assign = serializers.BooleanField(required=False, default=False)


class AvailabilityIn(serializers.Serializer):
    status = serializers.ChoiceField(choices=[Rider.Status.AVAILABLE, Rider.Status.OFFLINE])


class StatusIn(serializers.Serializer):
    status = serializers.ChoiceField(choices=OrderStatus.choices)


class StaffCreateIn(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    full_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    mobile_number = serializers.CharField(max_length=20)
    password = serializers.CharField(min_length=8, max_length=128, write_only=True)

    def validate_username(self, value):
        if not USERNAME_RE.match(value):
            raise serializers.ValidationError(
                "Username needs 3 or more letters, numbers, dots, dashes or underscores."
            )
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("This username is already taken.")
        return value

    def validate_mobile_number(self, value):
        digits = re.sub(r"\D", "", value)
        if not DIGITS_RE.match(digits):
            raise serializers.ValidationError("Enter a valid mobile number (10 to 15 digits).")
        return digits

    def validate(self, data):
        validate_password(data["password"])
        return data


class SettingsIn(serializers.Serializer):
    cafeName = serializers.CharField(max_length=150, source="cafe_name")
    branch = serializers.CharField(max_length=150, source="branch_label")
    email = serializers.EmailField(max_length=254)
    phone = serializers.CharField(max_length=20, allow_blank=True, required=False)
    currency = serializers.ChoiceField(choices=CURRENCIES, required=False)
    autoAccept = serializers.BooleanField(source="auto_accept", required=False)
    lowStockAlerts = serializers.BooleanField(source="low_stock_alerts", required=False)
    orderNotifications = serializers.BooleanField(source="order_notifications", required=False)
    deliveryNotifications = serializers.BooleanField(source="delivery_notifications", required=False)
    theme = serializers.ChoiceField(choices=THEMES, required=False)


class PasswordChangeIn(serializers.Serializer):
    otp = serializers.CharField(max_length=6)
    newPassword = serializers.CharField(min_length=8, max_length=128, write_only=True)

    def validate_otp(self, value):
        if not OTP_RE.match(value):
            raise serializers.ValidationError("The code is 6 digits.")
        return value

    def validate(self, data):
        validate_password(data["newPassword"], self.context["user"])
        return data


# ---------------------------------------------------------------- output

def out_branch(b):
    return {"id": b.id, "name": b.name, "address": b.address, "phone": b.phone, "is_active": b.is_active}


def out_order(o):
    items = o.items.all()
    history = o.status_history.all()
    return {
        "id": o.id,
        "platform_order_id": o.platform_order_id,
        "customer_name": o.customer_name,
        "customer_phone": o.customer_phone,
        "delivery_address": o.delivery_address,
        "branch": o.branch_id,
        "branch_name": o.branch.name,
        "platform": o.platform,
        "status": o.status,
        "total_amount": _money(o.total_amount),
        "items": [
            {"item_name": i.item_name, "quantity": i.quantity, "unit_price": _money(i.unit_price)}
            for i in items
        ],
        "status_history": [{"status": h.status, "changed_at": _iso(h.changed_at)} for h in history],
        "created_at": _iso(o.created_at),
        "updated_at": _iso(o.updated_at),
        "delivered_at": _iso(o.delivered_at),
    }


def out_stock(s):
    return {
        "id": s.id,
        "name": s.name,
        "category": s.category,
        "quantity": f"{s.quantity:.2f}",
        "min_stock": f"{s.min_stock:.2f}",
        "unit": s.unit,
        "created_at": _iso(s.created_at),
    }


def out_partner(p):
    return {
        "id": p.id,
        "company_name": p.company_name,
        "phone": p.phone,
        "vehicle_number": p.vehicle_number,
        "username": p.user.username,
        "branch_id": p.branch_id,
        "is_active": p.is_active,
        "rating": None,
        "created_at": _iso(p.created_at),
    }


def out_rider(r):
    return {
        "id": r.id,
        "name": r.name,
        "phone": r.phone,
        "vehicle_number": r.vehicle_number,
        "status": r.status,
        "is_active": r.is_active,
        "delivery_partner": r.delivery_partner_id,
        "branch": r.branch_id,
        "branch_name": r.branch.name,
    }


def out_assignment(a):
    return {
        "id": a.id,
        "order_id": a.order_id,
        "rider": a.rider_id,
        "rider_name": a.rider.name,
        "is_active": a.is_active,
        "assigned_at": _iso(a.assigned_at),
        "completed_at": _iso(a.completed_at),
    }


def out_staff(user):
    profile = getattr(user, "staff_profile", None)
    return {
        "id": user.id,
        "username": user.username,
        "fullName": profile.full_name if profile else "",
        "mobileNumber": profile.mobile_number if profile else "",
        "isActive": user.is_active,
    }


def out_settings(s):
    return {
        "cafeName": s.cafe_name,
        "branch": s.branch_label,
        "email": s.email,
        "phone": s.phone,
        "currency": s.currency,
        "autoAccept": s.auto_accept,
        "lowStockAlerts": s.low_stock_alerts,
        "orderNotifications": s.order_notifications,
        "deliveryNotifications": s.delivery_notifications,
        "theme": s.theme,
    }


def out_notification(n):
    return {
        "id": n.id,
        "title": n.title,
        "message": n.message,
        "kind": n.kind,
        "orderRef": n.order_ref,
        "isRead": n.is_read,
        "createdAt": _iso(n.created_at),
    }
