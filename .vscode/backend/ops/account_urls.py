from django.urls import path

from . import views

urlpatterns = [
    path("password/otp/", views.PasswordOtpView.as_view(), name="password-otp"),
    path("password/change/", views.PasswordChangeView.as_view(), name="password-change"),
]
