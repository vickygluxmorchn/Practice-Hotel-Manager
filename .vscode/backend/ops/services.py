"""Business rules for the manager: order flow, rider assignment, deliveries, staff and partners.

Every change that touches several rows runs inside a transaction, and the rows that decide
whether a change is allowed are locked first, so two staff members cannot double-assign a rider.
"""

import secrets
from datetime import timedelta

from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from .models import (
    DeliveryPartner,
    Notification,
    Order,
    OrderItem,
    OrderStatus,
    OrderStatusHistory,
    PasswordOtp,
    Rider,
    RiderAssignment,
    StaffProfile,
)
from .sms import send_sms

OTP_MINUTES = 5
OTP_MAX_ATTEMPTS = 5

# Steps the manager can take by hand. Rider steps happen through assignments.
STAFF_TRANSITIONS = {
    OrderStatus.ORDER_RECEIVED: {OrderStatus.ORDER_ACCEPTED, OrderStatus.CANCELLED},
    OrderStatus.ORDER_ACCEPTED: {OrderStatus.PREPARING},
    OrderStatus.PREPARING: {OrderStatus.READY_FOR_PICKUP},
}

# Delivery steps: action -> (order status it needs, order status it moves to)
DELIVERY_STEPS = {
    "pickup": (OrderStatus.RIDER_ASSIGNED, OrderStatus.PICKED_UP),
    "out_for_delivery": (OrderStatus.PICKED_UP, OrderStatus.OUT_FOR_DELIVERY),
    "complete": (OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED),
}


def order_ref(order):
    return order.platform_order_id or f"KC-{order.pk}"


def _label(status):
    return OrderStatus(status).label


def notify_staff(title, message, kind="INFO", ref=""):
    staff = User.objects.filter(is_staff=True, is_active=True)
    Notification.objects.bulk_create([
        Notification(user=user, title=title[:120], message=message[:400], kind=kind, order_ref=ref[:60])
        for user in staff
    ])


def _record(order, status):
    OrderStatusHistory.objects.create(order=order, status=status)


# ---------------------------------------------------------------- orders

@transaction.atomic
def create_order(data):
    items = data.pop("items")
    order = Order.objects.create(status=OrderStatus.ORDER_RECEIVED, **data)
    OrderItem.objects.bulk_create([
        OrderItem(order=order, item_name=i["item_name"], quantity=i["quantity"], unit_price=i["unit_price"])
        for i in items
    ])
    _record(order, OrderStatus.ORDER_RECEIVED)
    notify_staff(
        "New order",
        f"{order_ref(order)} from {order.customer_name} for {order.branch.name}.",
        kind="NEW_ORDER",
        ref=order_ref(order),
    )
    return order


@transaction.atomic
def change_order_status(order_id, new_status):
    order = Order.objects.select_for_update().filter(pk=order_id).first()
    if order is None:
        raise NotFound("Order not found.")
    if new_status not in STAFF_TRANSITIONS.get(order.status, set()):
        raise ValidationError(
            f"An order cannot move from {_label(order.status)} to {_label(new_status)}."
        )
    order.status = new_status
    order.save(update_fields=["status", "updated_at"])
    _record(order, new_status)
    return order


# ---------------------------------------------------------------- riders

@transaction.atomic
def assign_rider(order_id, rider_id=None):
    order = Order.objects.select_for_update().select_related("branch").filter(pk=order_id).first()
    if order is None:
        raise NotFound("Order not found.")
    if order.status != OrderStatus.READY_FOR_PICKUP:
        raise ValidationError("Only ready orders can be given a rider.")
    if RiderAssignment.objects.filter(order=order, is_active=True).exists():
        raise ValidationError("This order already has a rider.")

    eligible = (
        Rider.objects.select_for_update()
        .select_related("delivery_partner")
        .filter(
            is_active=True,
            status=Rider.Status.AVAILABLE,
            branch=order.branch,
            delivery_partner__is_active=True,
        )
        .order_by("id")
    )
    if rider_id:
        rider = eligible.filter(pk=rider_id).first()
        if rider is None:
            raise ValidationError("Selected rider is no longer available.")
    else:
        rider = eligible.first()
        if rider is None:
            raise ValidationError("No eligible riders available.")

    assignment = RiderAssignment.objects.create(order=order, rider=rider)
    rider.status = Rider.Status.ASSIGNED
    rider.save(update_fields=["status"])
    order.status = OrderStatus.RIDER_ASSIGNED
    order.save(update_fields=["status", "updated_at"])
    _record(order, OrderStatus.RIDER_ASSIGNED)
    notify_staff(
        "Rider assigned",
        f"{rider.name} is heading to the kitchen for {order_ref(order)}.",
        kind="RIDER_ASSIGNED",
        ref=order_ref(order),
    )
    return assignment


@transaction.atomic
def advance_assignment(assignment_id, action):
    if action not in DELIVERY_STEPS:
        raise NotFound("Unknown delivery step.")
    assignment = (
        RiderAssignment.objects.select_for_update()
        .select_related("order", "rider")
        .filter(pk=assignment_id)
        .first()
    )
    if assignment is None:
        raise NotFound("Assignment not found.")
    if not assignment.is_active:
        raise ValidationError("This delivery is already closed.")

    order, rider = assignment.order, assignment.rider
    needed, moves_to = DELIVERY_STEPS[action]
    if order.status != needed:
        raise ValidationError(f"Order must be {_label(needed)} before this step.")

    now = timezone.now()
    order.status = moves_to
    fields = ["status", "updated_at"]
    if action == "complete":
        order.delivered_at = now
        fields.append("delivered_at")
    order.save(update_fields=fields)
    _record(order, moves_to)

    if action == "complete":
        assignment.is_active = False
        assignment.completed_at = now
        assignment.save(update_fields=["is_active", "completed_at"])
        rider.status = Rider.Status.AVAILABLE if rider.is_active else Rider.Status.OFFLINE
    else:
        rider.status = Rider.Status.ON_DELIVERY
    rider.save(update_fields=["status"])

    messages = {
        "pickup": ("Order picked up", "PICKED_UP", f"{rider.name} picked up {order_ref(order)}."),
        "out_for_delivery": ("Out for delivery", "OUT_FOR_DELIVERY", f"{order_ref(order)} is on the way."),
        "complete": ("Delivered", "DELIVERED", f"{order_ref(order)} was delivered by {rider.name}."),
    }
    title, kind, text = messages[action]
    notify_staff(title, text, kind=kind, ref=order_ref(order))
    return assignment


@transaction.atomic
def set_rider_availability(rider_id, status):
    rider = Rider.objects.select_for_update().filter(pk=rider_id, is_active=True).first()
    if rider is None:
        raise NotFound("Rider not found.")
    if status not in (Rider.Status.AVAILABLE, Rider.Status.OFFLINE):
        raise ValidationError("Availability can only be set to Available or Offline.")
    if rider.status in (Rider.Status.ASSIGNED, Rider.Status.ON_DELIVERY) or rider.assignments.filter(
        is_active=True
    ).exists():
        raise ValidationError("This rider is on an assignment.")
    rider.status = status
    rider.save(update_fields=["status"])
    return rider


@transaction.atomic
def remove_rider(rider_id):
    rider = Rider.objects.select_for_update().filter(pk=rider_id, is_active=True).first()
    if rider is None:
        raise NotFound("Rider not found.")
    if rider.assignments.filter(is_active=True).exists():
        raise ValidationError("This rider is on an active delivery.")
    rider.is_active = False
    rider.status = Rider.Status.OFFLINE
    rider.save(update_fields=["is_active", "status"])


# ---------------------------------------------------------------- partners

@transaction.atomic
def create_partner(data):
    user = User.objects.create_user(username=data["username"], password=data["password"], is_staff=False)
    return DeliveryPartner.objects.create(
        user=user,
        company_name=data["company_name"],
        phone=data["phone"],
        vehicle_number=data.get("vehicle_number", ""),
        branch=data.get("branch"),
    )


@transaction.atomic
def remove_partner(partner_id):
    partner = DeliveryPartner.objects.select_related("user").filter(pk=partner_id, is_active=True).first()
    if partner is None:
        raise NotFound("Delivery partner not found.")
    partner.is_active = False
    partner.save(update_fields=["is_active"])
    partner.user.is_active = False
    partner.user.save(update_fields=["is_active"])


# ---------------------------------------------------------------- staff

@transaction.atomic
def create_staff(data):
    user = User.objects.create_user(
        username=data["username"], password=data["password"], is_staff=True
    )
    StaffProfile.objects.create(
        user=user, full_name=data.get("full_name", ""), mobile_number=data["mobile_number"]
    )
    return user


@transaction.atomic
def remove_staff(user_id, acting_user):
    user = User.objects.filter(pk=user_id, is_staff=True).first()
    if user is None:
        raise NotFound("Staff account not found.")
    if user.pk == acting_user.pk:
        raise ValidationError("You cannot remove the login you are signed in with.")
    user.is_active = False
    user.save(update_fields=["is_active"])


def _mask(number):
    return "*" * max(len(number) - 4, 0) + number[-4:]


def issue_password_code(user):
    profile = getattr(user, "staff_profile", None)
    if profile is None or not profile.mobile_number:
        raise ValidationError("No mobile number is on file for this account. Ask the owner to add one.")
    code = f"{secrets.randbelow(10 ** 6):06d}"
    PasswordOtp.objects.filter(user=user, used=False).update(used=True)
    PasswordOtp.objects.create(
        user=user,
        code_hash=make_password(code),
        expires_at=timezone.now() + timedelta(minutes=OTP_MINUTES),
    )
    send_sms(profile.mobile_number, f"Luxmor Restaurant: your password change code is {code}. It expires in {OTP_MINUTES} minutes.")
    return _mask(profile.mobile_number)


def change_password(user, code, new_password):
    # The failed-attempt count must be saved even though the request then fails, so this
    # function commits first and raises afterwards (raising inside atomic() would roll it back).
    problem = None
    with transaction.atomic():
        otp = (
            PasswordOtp.objects.select_for_update()
            .filter(user=user, used=False, expires_at__gt=timezone.now())
            .order_by("-created_at", "-id")
            .first()
        )
        if otp is None:
            problem = "The code has expired. Send a new code."
        elif not check_password(code, otp.code_hash):
            otp.attempts += 1
            if otp.attempts >= OTP_MAX_ATTEMPTS:
                otp.used = True
            otp.save(update_fields=["attempts", "used"])
            problem = "The code is wrong."
        else:
            validate_password(new_password, user)
            user.set_password(new_password)
            user.save(update_fields=["password"])
            otp.used = True
            otp.save(update_fields=["used"])
    if problem:
        raise ValidationError(problem)
