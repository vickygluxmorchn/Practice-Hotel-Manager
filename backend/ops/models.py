from django.contrib.auth.models import User
from django.db import models


class Branch(models.Model):
    name = models.CharField(max_length=120, unique=True)
    address = models.CharField(max_length=255, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class OrderStatus(models.TextChoices):
    ORDER_RECEIVED = "ORDER_RECEIVED", "New"
    ORDER_ACCEPTED = "ORDER_ACCEPTED", "Accepted"
    PREPARING = "PREPARING", "Preparing"
    READY_FOR_PICKUP = "READY_FOR_PICKUP", "Ready"
    RIDER_ASSIGNED = "RIDER_ASSIGNED", "Rider Assigned"
    PICKED_UP = "PICKED_UP", "Picked Up"
    OUT_FOR_DELIVERY = "OUT_FOR_DELIVERY", "Out for Delivery"
    DELIVERED = "DELIVERED", "Delivered"
    CANCELLED = "CANCELLED", "Cancelled"


class Order(models.Model):
    class Platform(models.TextChoices):
        SWIGGY = "SWIGGY", "Swiggy"
        ZOMATO = "ZOMATO", "Zomato"
        LUX_CAFE = "LUX_CAFE", "Luxmor Restaurant Direct"

    platform_order_id = models.CharField(max_length=60, unique=True, null=True, blank=True)
    customer_name = models.CharField(max_length=150)
    customer_phone = models.CharField(max_length=20)
    delivery_address = models.CharField(max_length=255)
    branch = models.ForeignKey(Branch, on_delete=models.PROTECT, related_name="orders")
    platform = models.CharField(max_length=20, choices=Platform.choices, default=Platform.LUX_CAFE)
    status = models.CharField(
        max_length=30, choices=OrderStatus.choices, default=OrderStatus.ORDER_RECEIVED, db_index=True
    )
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    delivered_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return self.platform_order_id or f"KC-{self.pk}"


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    item_name = models.CharField(max_length=150)
    quantity = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"{self.quantity} x {self.item_name}"


class OrderStatusHistory(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="status_history")
    status = models.CharField(max_length=30, choices=OrderStatus.choices)
    changed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["changed_at", "id"]
        verbose_name_plural = "order status history"


class StockItem(models.Model):
    name = models.CharField(max_length=120)
    category = models.CharField(max_length=40, default="Grocery")
    quantity = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    min_stock = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    unit = models.CharField(max_length=20, default="pcs")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class RestaurantSettings(models.Model):
    """One row per installation (always pk=1)."""

    cafe_name = models.CharField(max_length=150, default="LUXMOR RESTAURANT")
    branch_label = models.CharField(max_length=150, default="Chennai")
    email = models.EmailField(default="admin@luxmor.example")
    phone = models.CharField(max_length=20, blank=True, default="")
    currency = models.CharField(max_length=3, default="INR")
    auto_accept = models.BooleanField(default=False)
    low_stock_alerts = models.BooleanField(default=True)
    order_notifications = models.BooleanField(default=True)
    delivery_notifications = models.BooleanField(default=True)
    theme = models.CharField(max_length=10, default="dark")

    class Meta:
        verbose_name_plural = "restaurant settings"

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj


class DeliveryPartner(models.Model):
    """A delivery company. Its login is a normal (non-staff) user account."""

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="delivery_partner")
    company_name = models.CharField(max_length=200)
    phone = models.CharField(max_length=20)
    vehicle_number = models.CharField(max_length=20, blank=True)
    branch = models.ForeignKey(Branch, on_delete=models.SET_NULL, null=True, blank=True, related_name="partners")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["company_name"]

    def __str__(self):
        return self.company_name


class Rider(models.Model):
    class Status(models.TextChoices):
        AVAILABLE = "AVAILABLE", "Available"
        ASSIGNED = "ASSIGNED", "Assigned"
        ON_DELIVERY = "ON_DELIVERY", "On Delivery"
        OFFLINE = "OFFLINE", "Offline"

    delivery_partner = models.ForeignKey(DeliveryPartner, on_delete=models.CASCADE, related_name="riders")
    branch = models.ForeignKey(Branch, on_delete=models.PROTECT, related_name="riders")
    name = models.CharField(max_length=100)
    phone = models.CharField(max_length=20, blank=True)
    vehicle_number = models.CharField(max_length=20, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.OFFLINE)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return f"{self.name} ({self.get_status_display()})"


class RiderAssignment(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="rider_assignments")
    rider = models.ForeignKey(Rider, on_delete=models.CASCADE, related_name="assignments")
    assigned_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["-assigned_at", "-id"]

    def __str__(self):
        return f"{self.order} -> {self.rider}"


class StaffProfile(models.Model):
    """Extra details for a kitchen/manager login. The mobile number receives password codes."""

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="staff_profile")
    full_name = models.CharField(max_length=150, blank=True)
    mobile_number = models.CharField(max_length=15)

    def __str__(self):
        return self.user.username


class PasswordOtp(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="password_otps")
    code_hash = models.CharField(max_length=128)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]


class Notification(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="notifications")
    title = models.CharField(max_length=120)
    message = models.CharField(max_length=400)
    kind = models.CharField(max_length=30, default="INFO")
    order_ref = models.CharField(max_length=60, blank=True, default="")
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["user", "is_read"], name="ops_notif_user_read_idx")]

    def __str__(self):
        return f"{self.user.username}: {self.title}"
