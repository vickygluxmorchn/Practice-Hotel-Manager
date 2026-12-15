from django.contrib.auth.models import User
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from . import services
from .models import (
    Branch,
    DeliveryPartner,
    Notification,
    Order,
    RestaurantSettings,
    Rider,
    RiderAssignment,
    StockItem,
)
from .permissions import IsStaffMember
from .serializers import (
    AssignIn,
    AvailabilityIn,
    OrderCreateIn,
    PartnerCreateIn,
    PasswordChangeIn,
    RiderIn,
    SettingsIn,
    StaffCreateIn,
    StaffTokenSerializer,
    StatusIn,
    StockIn,
    out_assignment,
    out_branch,
    out_notification,
    out_order,
    out_partner,
    out_rider,
    out_settings,
    out_staff,
    out_stock,
)


# ---------------------------------------------------------------- sign-in

class StaffTokenView(TokenObtainPairView):
    serializer_class = StaffTokenSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


class StaffTokenRefreshView(TokenRefreshView):
    pass


class StaffAPIView(APIView):
    permission_classes = [IsStaffMember]


# ---------------------------------------------------------------- branches

class BranchListView(StaffAPIView):
    def get(self, request):
        return Response([out_branch(b) for b in Branch.objects.all()])


# ---------------------------------------------------------------- orders

class OrderListView(StaffAPIView):
    def get(self, request):
        orders = Order.objects.select_related("branch").prefetch_related("items", "status_history")
        return Response([out_order(o) for o in orders])

    def post(self, request):
        data = OrderCreateIn(data=request.data)
        data.is_valid(raise_exception=True)
        order = services.create_order(dict(data.validated_data))
        order = Order.objects.select_related("branch").prefetch_related("items", "status_history").get(pk=order.pk)
        return Response(out_order(order), status=status.HTTP_201_CREATED)


class OrderDetailView(StaffAPIView):
    def get(self, request, pk):
        order = get_object_or_404(
            Order.objects.select_related("branch").prefetch_related("items", "status_history"), pk=pk
        )
        return Response(out_order(order))


class OrderStatusView(StaffAPIView):
    def post(self, request, pk):
        data = StatusIn(data=request.data)
        data.is_valid(raise_exception=True)
        services.change_order_status(pk, data.validated_data["status"])
        order = Order.objects.select_related("branch").prefetch_related("items", "status_history").get(pk=pk)
        return Response(out_order(order))


# ---------------------------------------------------------------- stock

class StockListView(StaffAPIView):
    def get(self, request):
        return Response([out_stock(s) for s in StockItem.objects.all()])

    def post(self, request):
        data = StockIn(data=request.data)
        data.is_valid(raise_exception=True)
        item = StockItem.objects.create(**data.validated_data)
        return Response(out_stock(item), status=status.HTTP_201_CREATED)


class StockDetailView(StaffAPIView):
    def get(self, request, pk):
        return Response(out_stock(get_object_or_404(StockItem, pk=pk)))

    def patch(self, request, pk):
        item = get_object_or_404(StockItem, pk=pk)
        data = StockIn(item, data=request.data, partial=True)
        data.is_valid(raise_exception=True)
        for field, value in data.validated_data.items():
            setattr(item, field, value)
        item.save()
        return Response(out_stock(item))

    def delete(self, request, pk):
        get_object_or_404(StockItem, pk=pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------- delivery partners

class PartnerListView(StaffAPIView):
    def get(self, request):
        partners = DeliveryPartner.objects.select_related("user").order_by("id")
        return Response([out_partner(p) for p in partners])

    def post(self, request):
        data = PartnerCreateIn(data=request.data)
        data.is_valid(raise_exception=True)
        partner = services.create_partner(dict(data.validated_data))
        partner = DeliveryPartner.objects.select_related("user").get(pk=partner.pk)
        return Response(out_partner(partner), status=status.HTTP_201_CREATED)


class PartnerDetailView(StaffAPIView):
    def get(self, request, pk):
        partner = get_object_or_404(DeliveryPartner.objects.select_related("user"), pk=pk)
        return Response(out_partner(partner))

    def delete(self, request, pk):
        # Soft delete: the partner's login is switched off, but history is kept.
        services.remove_partner(pk)
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------- riders

class RiderListView(StaffAPIView):
    def get(self, request):
        riders = Rider.objects.select_related("branch")
        return Response([out_rider(r) for r in riders])

    def post(self, request):
        data = RiderIn(data=request.data)
        data.is_valid(raise_exception=True)
        rider = Rider.objects.create(**data.validated_data)
        rider = Rider.objects.select_related("branch").get(pk=rider.pk)
        return Response(out_rider(rider), status=status.HTTP_201_CREATED)


class RiderDetailView(StaffAPIView):
    def get(self, request, pk):
        return Response(out_rider(get_object_or_404(Rider.objects.select_related("branch"), pk=pk)))

    def delete(self, request, pk):
        # Soft delete: keeps the rider's delivery history.
        services.remove_rider(pk)
        return Response(status=status.HTTP_204_NO_CONTENT)


class RiderAvailabilityView(StaffAPIView):
    def post(self, request, pk):
        data = AvailabilityIn(data=request.data)
        data.is_valid(raise_exception=True)
        services.set_rider_availability(pk, data.validated_data["status"])
        rider = Rider.objects.select_related("branch").get(pk=pk)
        return Response(out_rider(rider))


# ---------------------------------------------------------------- assignments

class AssignmentListView(StaffAPIView):
    def get(self, request):
        assignments = RiderAssignment.objects.select_related("rider")
        return Response([out_assignment(a) for a in assignments])


class AssignRiderView(StaffAPIView):
    def post(self, request):
        data = AssignIn(data=request.data)
        data.is_valid(raise_exception=True)
        rider_id = data.validated_data.get("rider_id")
        assignment = services.assign_rider(data.validated_data["order_id"], rider_id)
        assignment = RiderAssignment.objects.select_related("rider").get(pk=assignment.pk)
        return Response(out_assignment(assignment), status=status.HTTP_201_CREATED)


class AssignmentStepView(StaffAPIView):
    def post(self, request, pk, action):
        assignment = services.advance_assignment(pk, action)
        assignment = RiderAssignment.objects.select_related("rider").get(pk=assignment.pk)
        return Response(out_assignment(assignment))


# ---------------------------------------------------------------- staff accounts

class StaffListView(StaffAPIView):
    def get(self, request):
        users = User.objects.filter(is_staff=True).select_related("staff_profile").order_by("username")
        return Response([out_staff(u) for u in users])

    def post(self, request):
        data = StaffCreateIn(data=request.data)
        data.is_valid(raise_exception=True)
        user = services.create_staff(dict(data.validated_data))
        user = User.objects.select_related("staff_profile").get(pk=user.pk)
        return Response(out_staff(user), status=status.HTTP_201_CREATED)


class StaffDetailView(StaffAPIView):
    def delete(self, request, pk):
        services.remove_staff(pk, request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------- settings

class SettingsView(StaffAPIView):
    def get(self, request):
        return Response(out_settings(RestaurantSettings.load()))

    def patch(self, request):
        settings_obj = RestaurantSettings.load()
        data = SettingsIn(data=request.data, partial=True)
        data.is_valid(raise_exception=True)
        for field, value in data.validated_data.items():
            setattr(settings_obj, field, value)
        settings_obj.save()
        return Response(out_settings(settings_obj))


# ---------------------------------------------------------------- notifications

class NotificationListView(StaffAPIView):
    def get(self, request):
        mine = Notification.objects.filter(user=request.user)
        unread = mine.filter(is_read=False).count()
        return Response({
            "items": [out_notification(n) for n in mine[:50]],
            "unreadCount": unread,
        })


class NotificationReadAllView(StaffAPIView):
    def post(self, request):
        Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response(status=status.HTTP_204_NO_CONTENT)


class NotificationReadView(StaffAPIView):
    def post(self, request, pk):
        notification = get_object_or_404(Notification, pk=pk, user=request.user)
        notification.is_read = True
        notification.save(update_fields=["is_read"])
        return Response(out_notification(notification))


# ---------------------------------------------------------------- password change

class PasswordOtpView(StaffAPIView):
    def post(self, request):
        masked = services.issue_password_code(request.user)
        return Response({"sentTo": masked})


class PasswordChangeView(StaffAPIView):
    def post(self, request):
        data = PasswordChangeIn(data=request.data, context={"user": request.user})
        data.is_valid(raise_exception=True)
        services.change_password(request.user, data.validated_data["otp"], data.validated_data["newPassword"])
        return Response(status=status.HTTP_204_NO_CONTENT)
