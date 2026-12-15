from django.urls import path

from . import views

urlpatterns = [
    # Sign-in (JWT). Staff only.
    path("token/", views.StaffTokenView.as_view(), name="ops-token"),
    path("token/refresh/", views.StaffTokenRefreshView.as_view(), name="ops-token-refresh"),

    path("branches/", views.BranchListView.as_view(), name="ops-branches"),

    path("orders/", views.OrderListView.as_view(), name="ops-orders"),
    path("orders/<int:pk>/", views.OrderDetailView.as_view(), name="ops-order"),
    path("orders/<int:pk>/update_status/", views.OrderStatusView.as_view(), name="ops-order-status"),

    path("stock/", views.StockListView.as_view(), name="ops-stock"),
    path("stock/<int:pk>/", views.StockDetailView.as_view(), name="ops-stock-item"),

    path("partners/", views.PartnerListView.as_view(), name="ops-partners"),
    path("partners/<int:pk>/", views.PartnerDetailView.as_view(), name="ops-partner"),

    path("riders/", views.RiderListView.as_view(), name="ops-riders"),
    path("riders/<int:pk>/", views.RiderDetailView.as_view(), name="ops-rider"),
    path("riders/<int:pk>/update_availability/", views.RiderAvailabilityView.as_view(), name="ops-rider-availability"),

    path("assignments/", views.AssignmentListView.as_view(), name="ops-assignments"),
    path("assignments/assign/", views.AssignRiderView.as_view(), name="ops-assign"),
    path("assignments/<int:pk>/<str:action>/", views.AssignmentStepView.as_view(), name="ops-assignment-step"),

    path("staff/", views.StaffListView.as_view(), name="ops-staff"),
    path("staff/<int:pk>/", views.StaffDetailView.as_view(), name="ops-staff-member"),

    path("settings/", views.SettingsView.as_view(), name="ops-settings"),

    path("notifications/", views.NotificationListView.as_view(), name="ops-notifications"),
    path("notifications/read-all/", views.NotificationReadAllView.as_view(), name="ops-notifications-read-all"),
    path("notifications/<int:pk>/read/", views.NotificationReadView.as_view(), name="ops-notification-read"),
]
