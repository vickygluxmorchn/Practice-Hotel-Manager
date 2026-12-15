from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("django-admin/", admin.site.urls),
    # Public menu, read by the create-order form
    path("api/menu/", include("menu.urls")),
    # Password change for the signed-in staff member
    path("api/account/", include("ops.account_urls")),
    # Manager API: sign-in, orders, branches, stock, partners, riders, staff, settings
    path("api/ops/", include("ops.urls")),
]
