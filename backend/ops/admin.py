from django.contrib import admin

from .models import (
    Branch,
    DeliveryPartner,
    Notification,
    Order,
    OrderItem,
    PasswordOtp,
    RestaurantSettings,
    Rider,
    RiderAssignment,
    StaffProfile,
    StockItem,
)


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0


@admin.register(Branch)
class BranchAdmin(admin.ModelAdmin):
    list_display = ("name", "phone", "is_active")
    list_editable = ("is_active",)


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("__str__", "customer_name", "branch", "platform", "status", "total_amount", "created_at")
    list_filter = ("status", "platform", "branch")
    search_fields = ("platform_order_id", "customer_name", "customer_phone")
    inlines = [OrderItemInline]


@admin.register(StockItem)
class StockItemAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "quantity", "min_stock", "unit")
    search_fields = ("name",)


@admin.register(RestaurantSettings)
class RestaurantSettingsAdmin(admin.ModelAdmin):
    pass


@admin.register(DeliveryPartner)
class DeliveryPartnerAdmin(admin.ModelAdmin):
    list_display = ("company_name", "phone", "branch", "is_active")
    list_editable = ("is_active",)


@admin.register(Rider)
class RiderAdmin(admin.ModelAdmin):
    list_display = ("name", "delivery_partner", "branch", "status", "is_active")
    list_filter = ("status", "branch", "is_active")


@admin.register(RiderAssignment)
class RiderAssignmentAdmin(admin.ModelAdmin):
    list_display = ("order", "rider", "assigned_at", "completed_at", "is_active")


@admin.register(StaffProfile)
class StaffProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "full_name", "mobile_number")


admin.site.register(PasswordOtp)
admin.site.register(Notification)
