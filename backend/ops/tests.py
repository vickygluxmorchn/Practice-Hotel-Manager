import re
from decimal import Decimal

from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from menu.models import Category, MenuItem
from ops import sms
from ops.models import (
    Branch,
    DeliveryPartner,
    Notification,
    Order,
    OrderStatus,
    Rider,
    RiderAssignment,
    StaffProfile,
    StockItem,
)

MANAGER_PASSWORD = "Luxmor#2026"


@override_settings(SMS_BACKEND="locmem")
class ManagerApiTests(APITestCase):
    def setUp(self):
        cache.clear()  # the sign-in rate limit is counted in the cache
        sms.SENT_MESSAGES.clear()
        self.chennai = Branch.objects.create(name="Chennai")
        self.manager = User.objects.create_user("manager", password=MANAGER_PASSWORD, is_staff=True)
        StaffProfile.objects.create(user=self.manager, full_name="Manager", mobile_number="9876543210")

        self.partner_user = User.objects.create_user("partner", password="Partner#2026")
        self.partner = DeliveryPartner.objects.create(
            user=self.partner_user, company_name="Swift Riders", phone="9876501234", branch=self.chennai
        )
        self.rider = Rider.objects.create(
            delivery_partner=self.partner, branch=self.chennai, name="Arun", status=Rider.Status.AVAILABLE
        )
        self.sign_in("manager", MANAGER_PASSWORD)

    # helpers
    def sign_in(self, username, password):
        res = self.client.post("/api/ops/token/", {"username": username, "password": password}, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        return res.data

    def order_payload(self, **overrides):
        payload = {
            "platform_order_id": "T-1",
            "customer_name": "Meera",
            "customer_phone": "9988776655",
            "delivery_address": "12, Gandhi Street",
            "branch": self.chennai.pk,
            "platform": "LUX_CAFE",
            "total_amount": "450.00",
            "items": [
                {"item_name": "Paneer Tikka", "quantity": 2, "unit_price": "180.00"},
                {"item_name": "Mango Lassi", "quantity": 1, "unit_price": "90.00"},
            ],
        }
        payload.update(overrides)
        return payload

    def make_ready_order(self, ref="T-1"):
        res = self.client.post("/api/ops/orders/", self.order_payload(platform_order_id=ref), format="json")
        self.assertEqual(res.status_code, 201, res.data)
        order_id = res.data["id"]
        for step in ("ORDER_ACCEPTED", "PREPARING", "READY_FOR_PICKUP"):
            res = self.client.post(f"/api/ops/orders/{order_id}/update_status/", {"status": step}, format="json")
            self.assertEqual(res.status_code, 200, res.data)
        return order_id

    # sign-in and access

    def test_staff_sign_in_returns_tokens(self):
        data = self.client.post("/api/ops/token/", {"username": "manager", "password": MANAGER_PASSWORD}, format="json").data
        self.assertIn("access", data)
        self.assertIn("refresh", data)

    def test_wrong_password_is_refused_with_a_readable_message(self):
        res = self.client.post("/api/ops/token/", {"username": "manager", "password": "nope"}, format="json")
        self.assertEqual(res.status_code, 401)
        self.assertEqual(res.data["message"], "No active account found with the given credentials")

    def test_partner_account_cannot_open_the_manager(self):
        res = self.client.post("/api/ops/token/", {"username": "partner", "password": "Partner#2026"}, format="json")
        self.assertEqual(res.status_code, 401)
        self.assertEqual(res.data["message"], "Invalid username or password.")

    def test_manager_endpoints_need_a_token(self):
        self.client.credentials()
        self.assertEqual(self.client.get("/api/ops/orders/").status_code, 401)

    def test_refresh_token_gives_a_new_access_token(self):
        tokens = self.sign_in("manager", MANAGER_PASSWORD)
        res = self.client.post("/api/ops/token/refresh/", {"refresh": tokens["refresh"]}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertIn("access", res.data)

    def test_menu_is_public(self):
        self.client.credentials()
        category = Category.objects.create(name="Starters")
        MenuItem.objects.create(category=category, name="Paneer Tikka", base_price=Decimal("180"), is_veg=True)
        res = self.client.get("/api/menu/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data[0]["name"], "Paneer Tikka")
        self.assertEqual(res.data[0]["basePrice"], 180.0)
        self.assertTrue(res.data[0]["isVeg"])

    # orders

    def test_order_flow_new_to_ready(self):
        self.make_ready_order()
        res = self.client.get("/api/ops/orders/")
        self.assertEqual(len(res.data), 1)
        order = res.data[0]
        self.assertEqual(order["status"], "READY_FOR_PICKUP")
        self.assertEqual(order["total_amount"], "450.00")
        self.assertEqual(order["branch_name"], "Chennai")
        self.assertTrue(any(h["status"] == "READY_FOR_PICKUP" for h in order["status_history"]))

    def test_cannot_skip_a_step(self):
        res = self.client.post("/api/ops/orders/", self.order_payload(), format="json")
        order_id = res.data["id"]
        res = self.client.post(f"/api/ops/orders/{order_id}/update_status/", {"status": "READY_FOR_PICKUP"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("cannot move from New to Ready", res.data["message"])

    def test_order_total_must_match_items(self):
        res = self.client.post("/api/ops/orders/", self.order_payload(total_amount="999.00"), format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("does not match the items", res.data["message"])

    def test_duplicate_platform_order_id_is_refused(self):
        self.client.post("/api/ops/orders/", self.order_payload(), format="json")
        res = self.client.post("/api/ops/orders/", self.order_payload(), format="json")
        self.assertEqual(res.status_code, 400)

    def test_new_order_notifies_staff(self):
        self.client.post("/api/ops/orders/", self.order_payload(), format="json")
        res = self.client.get("/api/ops/notifications/")
        self.assertEqual(res.data["unreadCount"], 1)
        self.assertEqual(res.data["items"][0]["title"], "New order")

    # riders and deliveries

    def test_rider_is_assigned_and_completes_delivery(self):
        order_id = self.make_ready_order()
        res = self.client.post("/api/ops/assignments/assign/", {"order_id": order_id, "auto_assign": True}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        assignment_id = res.data["id"]
        self.assertEqual(res.data["rider_name"], "Arun")

        self.rider.refresh_from_db()
        self.assertEqual(self.rider.status, Rider.Status.ASSIGNED)
        self.assertEqual(Order.objects.get(pk=order_id).status, OrderStatus.RIDER_ASSIGNED)

        for step in ("pickup", "out_for_delivery", "complete"):
            res = self.client.post(f"/api/ops/assignments/{assignment_id}/{step}/", {}, format="json")
            self.assertEqual(res.status_code, 200, res.data)

        order = Order.objects.get(pk=order_id)
        self.assertEqual(order.status, OrderStatus.DELIVERED)
        self.assertIsNotNone(order.delivered_at)
        self.rider.refresh_from_db()
        self.assertEqual(self.rider.status, Rider.Status.AVAILABLE)
        assignment = RiderAssignment.objects.get(pk=assignment_id)
        self.assertFalse(assignment.is_active)
        self.assertIsNotNone(assignment.completed_at)
        self.assertTrue(Notification.objects.filter(title="Delivered").exists())

    def test_delivery_step_out_of_order_is_refused(self):
        order_id = self.make_ready_order()
        assignment_id = self.client.post("/api/ops/assignments/assign/", {"order_id": order_id}, format="json").data["id"]
        res = self.client.post(f"/api/ops/assignments/{assignment_id}/complete/", {}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("must be Out for Delivery", res.data["message"])

    def test_order_cannot_get_two_riders(self):
        order_id = self.make_ready_order()
        Rider.objects.create(delivery_partner=self.partner, branch=self.chennai, name="Second", status=Rider.Status.AVAILABLE)
        self.client.post("/api/ops/assignments/assign/", {"order_id": order_id}, format="json")
        res = self.client.post("/api/ops/assignments/assign/", {"order_id": order_id}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_busy_rider_cannot_be_picked_by_id(self):
        order_id = self.make_ready_order()
        self.rider.status = Rider.Status.ON_DELIVERY
        self.rider.save()
        res = self.client.post("/api/ops/assignments/assign/", {"order_id": order_id, "rider_id": self.rider.pk}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data["message"], "Selected rider is no longer available.")

    def test_rider_on_delivery_cannot_be_taken_offline(self):
        self.rider.status = Rider.Status.ASSIGNED
        self.rider.save()
        res = self.client.post(f"/api/ops/riders/{self.rider.pk}/update_availability/", {"status": "OFFLINE"}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_rider_can_be_set_offline_and_back(self):
        res = self.client.post(f"/api/ops/riders/{self.rider.pk}/update_availability/", {"status": "OFFLINE"}, format="json")
        self.assertEqual(res.data["status"], "OFFLINE")
        res = self.client.post(f"/api/ops/riders/{self.rider.pk}/update_availability/", {"status": "AVAILABLE"}, format="json")
        self.assertEqual(res.data["status"], "AVAILABLE")

    # stock

    def test_stock_create_update_delete(self):
        res = self.client.post("/api/ops/stock/", {"name": "Basmati  Rice", "category": "Grocery", "quantity": "10.00", "min_stock": "2.00", "unit": "kg"}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["name"], "Basmati Rice")
        item_id = res.data["id"]

        dup = self.client.post("/api/ops/stock/", {"name": "basmati rice", "category": "Grocery", "quantity": "1", "min_stock": "0", "unit": "kg"}, format="json")
        self.assertEqual(dup.status_code, 400)

        res = self.client.patch(f"/api/ops/stock/{item_id}/", {"quantity": "3.50"}, format="json")
        self.assertEqual(res.data["quantity"], "3.50")

        res = self.client.delete(f"/api/ops/stock/{item_id}/")
        self.assertEqual(res.status_code, 204)
        self.assertFalse(StockItem.objects.filter(pk=item_id).exists())

    # partners

    def test_partner_is_created_with_a_login_and_switched_off(self):
        res = self.client.post("/api/ops/partners/", {
            "company_name": "Zoom Delivery", "phone": "98765 11122", "username": "zoom.1",
            "password": "Zoom#2026pw", "vehicle_number": "", "branch_id": self.chennai.pk,
        }, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["phone"], "9876511122")
        partner_id = res.data["id"]

        res = self.client.delete(f"/api/ops/partners/{partner_id}/")
        self.assertEqual(res.status_code, 204)
        self.assertFalse(User.objects.get(username="zoom.1").is_active)

    def test_partner_needs_a_valid_mobile_number(self):
        res = self.client.post("/api/ops/partners/", {
            "company_name": "X", "phone": "12", "username": "xx.partner",
            "password": "Zoom#2026pw", "branch_id": None,
        }, format="json")
        self.assertEqual(res.status_code, 400)

    # staff, settings

    def test_staff_account_create_and_remove(self):
        res = self.client.post("/api/ops/staff/", {
            "username": "kitchen1", "full_name": "Kitchen One", "mobile_number": "9000000001", "password": "Kitchen#2026",
        }, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["fullName"], "Kitchen One")
        self.assertTrue(res.data["isActive"])

        res = self.client.delete(f"/api/ops/staff/{self.manager.pk}/")
        self.assertEqual(res.status_code, 400)  # cannot remove the login in use

        staff_id = User.objects.get(username="kitchen1").pk
        self.assertEqual(self.client.delete(f"/api/ops/staff/{staff_id}/").status_code, 204)
        self.assertFalse(User.objects.get(username="kitchen1").is_active)

    def test_settings_use_camel_case_and_save(self):
        res = self.client.get("/api/ops/settings/")
        self.assertEqual(res.data["cafeName"], "LUXMOR RESTAURANT")
        res = self.client.patch("/api/ops/settings/", {"theme": "light", "autoAccept": True}, format="json")
        self.assertEqual(res.data["theme"], "light")
        self.assertTrue(res.data["autoAccept"])

    # password codes

    def test_password_change_with_code_from_sms(self):
        res = self.client.post("/api/account/password/otp/", {}, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertTrue(res.data["sentTo"].endswith("3210"))
        code = re.search(r"code is (\d{6})", sms.SENT_MESSAGES[-1][1]).group(1)

        res = self.client.post("/api/account/password/change/", {"otp": "000000", "newPassword": "Brand#New2026"}, format="json")
        self.assertEqual(res.status_code, 400)

        res = self.client.post("/api/account/password/change/", {"otp": code, "newPassword": "Brand#New2026"}, format="json")
        self.assertEqual(res.status_code, 204, res.data)
        self.sign_in("manager", "Brand#New2026")

    def test_code_stops_working_after_five_wrong_tries(self):
        self.client.post("/api/account/password/otp/", {}, format="json")
        code = re.search(r"code is (\d{6})", sms.SENT_MESSAGES[-1][1]).group(1)
        wrong = "000000" if code != "000000" else "111111"
        for _ in range(5):
            self.client.post("/api/account/password/change/", {"otp": wrong, "newPassword": "Brand#New2026"}, format="json")
        res = self.client.post("/api/account/password/change/", {"otp": code, "newPassword": "Brand#New2026"}, format="json")
        self.assertEqual(res.status_code, 400)
