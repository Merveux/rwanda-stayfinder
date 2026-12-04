import threading
from datetime import timedelta
from decimal import Decimal

from django.core.cache import cache
from django.db import connection
from django.test import TransactionTestCase, skipUnlessDBFeature
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase

from accounts.models import User
from destinations.models import Destination
from properties.models import Amenity, Property, RoomInventory, RoomType

from .models import Booking
from .services import create_booking


def make_world(instant=True, units=1):
    cache.clear()
    owner = User.objects.create_user("owner@t.dev", "Passw0rd!x", full_name="Owner", role="owner")
    other_owner = User.objects.create_user("owner2@t.dev", "Passw0rd!x", full_name="Owner Two", role="owner")
    guest = User.objects.create_user("guest@t.dev", "Passw0rd!x", full_name="Guest One")
    guest2 = User.objects.create_user("guest2@t.dev", "Passw0rd!x", full_name="Guest Two")
    admin = User.objects.create_superuser("admin@t.dev", "Passw0rd!x", full_name="Admin")
    dest = Destination.objects.create(name="Kigali")
    pool = Amenity.objects.create(name="Pool", code="pool")
    prop = Property.objects.create(
        owner=owner, name="Test Hotel", property_type="hotel", destination=dest,
        short_description="Short", description="x" * 60, status="approved", tax_rate=Decimal("18"),
        booking_mode="instant" if instant else "request", live_inventory_verified=instant,
    )
    prop.amenities.add(pool)
    room = RoomType.objects.create(property=prop, name="Double", max_guests=2, price_per_night=Decimal("100"), total_units=units)
    return dict(owner=owner, other_owner=other_owner, guest=guest, guest2=guest2, admin=admin, dest=dest, prop=prop, room=room)


def payload(w, ci, nights=2, qty=1, guests=2):
    return {
        "property": str(w["prop"].id), "check_in": ci.isoformat(), "check_out": (ci + timedelta(days=nights)).isoformat(),
        "guests": guests, "rooms": [{"room_type": str(w["room"].id), "quantity": qty}],
        "guest_full_name": "Guest One", "guest_email": "guest@t.dev", "guest_phone": "+447700900123",
        "accept_terms": True,
    }


class BookingFlowTests(APITestCase):
    def setUp(self):
        self.w = make_world(instant=True, units=1)
        self.ci = timezone.localdate() + timedelta(days=10)

    def test_quote_calculates_totals(self):
        res = self.client.post("/api/bookings/quote/", payload(self.w, self.ci, nights=3), format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(Decimal(res.data["subtotal"]), Decimal("300.00"))
        self.assertEqual(Decimal(res.data["tax_amount"]), Decimal("54.00"))
        self.assertEqual(Decimal(res.data["total_amount"]), Decimal("354.00"))

    def test_price_override_used(self):
        RoomInventory.objects.create(room_type=self.w["room"], date=self.ci, units_available=1, price_override=Decimal("150"))
        res = self.client.post("/api/bookings/quote/", payload(self.w, self.ci, nights=2), format="json")
        self.assertEqual(Decimal(res.data["subtotal"]), Decimal("250.00"))

    def test_instant_booking_confirms_and_blocks_overlap(self):
        self.client.force_authenticate(self.w["guest"])
        res = self.client.post("/api/bookings/", payload(self.w, self.ci), format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["status"], "confirmed")

        self.client.force_authenticate(self.w["guest2"])
        overlap = payload(self.w, self.ci + timedelta(days=1))
        overlap["guest_email"] = "guest2@t.dev"
        res = self.client.post("/api/bookings/", overlap, format="json")
        self.assertEqual(res.status_code, 409, res.data)

    def test_back_to_back_stays_allowed(self):
        self.client.force_authenticate(self.w["guest"])
        self.client.post("/api/bookings/", payload(self.w, self.ci, nights=2), format="json")
        self.client.force_authenticate(self.w["guest2"])
        res = self.client.post("/api/bookings/", payload(self.w, self.ci + timedelta(days=2)), format="json")
        self.assertEqual(res.status_code, 201, res.data)

    def test_closed_date_blocks_instant_booking(self):
        RoomInventory.objects.create(room_type=self.w["room"], date=self.ci, units_available=0)
        self.client.force_authenticate(self.w["guest"])
        res = self.client.post("/api/bookings/", payload(self.w, self.ci), format="json")
        self.assertEqual(res.status_code, 409)

    def test_capacity_validation(self):
        self.client.force_authenticate(self.w["guest"])
        res = self.client.post("/api/bookings/", payload(self.w, self.ci, guests=3), format="json")
        self.assertEqual(res.status_code, 400)

    def test_past_dates_rejected(self):
        self.client.force_authenticate(self.w["guest"])
        res = self.client.post("/api/bookings/", payload(self.w, timezone.localdate() - timedelta(days=1)), format="json")
        self.assertEqual(res.status_code, 400)

    def test_customer_cannot_see_others_bookings(self):
        self.client.force_authenticate(self.w["guest"])
        booking_id = self.client.post("/api/bookings/", payload(self.w, self.ci), format="json").data["id"]
        self.client.force_authenticate(self.w["guest2"])
        self.assertEqual(self.client.get(f"/api/bookings/{booking_id}/").status_code, 404)


class RequestModeTests(APITestCase):
    def setUp(self):
        self.w = make_world(instant=False, units=1)
        self.ci = timezone.localdate() + timedelta(days=10)

    def test_request_is_pending_until_owner_confirms(self):
        self.client.force_authenticate(self.w["guest"])
        res = self.client.post("/api/bookings/", payload(self.w, self.ci), format="json")
        self.assertEqual(res.data["status"], "pending")
        bid = res.data["id"]

        # another owner cannot confirm it
        self.client.force_authenticate(self.w["other_owner"])
        self.assertEqual(self.client.post(f"/api/owner/bookings/{bid}/confirm/").status_code, 404)

        self.client.force_authenticate(self.w["owner"])
        res = self.client.post(f"/api/owner/bookings/{bid}/confirm/", {"message": "See you soon"}, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(res.data["status"], "confirmed")

    def test_confirm_rechecks_inventory(self):
        self.client.force_authenticate(self.w["guest"])
        a = self.client.post("/api/bookings/", payload(self.w, self.ci), format="json").data["id"]
        self.client.force_authenticate(self.w["guest2"])
        b = self.client.post("/api/bookings/", payload(self.w, self.ci), format="json").data["id"]

        self.client.force_authenticate(self.w["owner"])
        self.assertEqual(self.client.post(f"/api/owner/bookings/{a}/confirm/").status_code, 200)
        self.assertEqual(self.client.post(f"/api/owner/bookings/{b}/confirm/").status_code, 409)

    def test_customer_cancel_pending(self):
        self.client.force_authenticate(self.w["guest"])
        bid = self.client.post("/api/bookings/", payload(self.w, self.ci), format="json").data["id"]
        res = self.client.post(f"/api/bookings/{bid}/cancel/", {"reason": "Plans changed"}, format="json")
        self.assertEqual(res.data["status"], "cancelled")

    def test_duplicate_booking_rejected(self):
        self.client.force_authenticate(self.w["guest"])
        self.client.post("/api/bookings/", payload(self.w, self.ci), format="json")
        res = self.client.post("/api/bookings/", payload(self.w, self.ci), format="json")
        self.assertEqual(res.status_code, 400)


class PermissionAndSearchTests(APITestCase):
    def setUp(self):
        self.w = make_world()

    def test_owner_cannot_edit_another_owners_property(self):
        self.client.force_authenticate(self.w["other_owner"])
        res = self.client.patch(f"/api/properties/{self.w['prop'].id}/", {"name": "Hacked"}, format="json")
        self.assertIn(res.status_code, (403, 404))

    def test_customer_cannot_create_property(self):
        self.client.force_authenticate(self.w["guest"])
        res = self.client.post("/api/properties/", {"name": "X"}, format="json")
        self.assertEqual(res.status_code, 403)

    def test_unapproved_property_hidden(self):
        self.w["prop"].status = "pending"
        self.w["prop"].save()
        self.assertEqual(self.client.get("/api/properties/").data["count"], 0)
        self.assertEqual(self.client.get(f"/api/properties/{self.w['prop'].id}/").status_code, 404)

    def test_admin_endpoints_require_admin(self):
        self.client.force_authenticate(self.w["owner"])
        self.assertEqual(self.client.get("/api/admin/dashboard/").status_code, 403)
        self.client.force_authenticate(self.w["admin"])
        self.assertEqual(self.client.get("/api/admin/dashboard/").status_code, 200)

    def test_filters(self):
        r = self.client.get("/api/properties/", {"amenities": "pool", "max_price": 150, "destination": "kigali"})
        self.assertEqual(r.data["count"], 1)
        r = self.client.get("/api/properties/", {"max_price": 50})
        self.assertEqual(r.data["count"], 0)
        r = self.client.get("/api/properties/", {"amenities": "gym"})
        self.assertEqual(r.data["count"], 0)

    def test_date_search_excludes_fully_booked(self):
        ci = timezone.localdate() + timedelta(days=5)
        create_booking(self.w["guest"], self.w["prop"], {
            "check_in": ci, "check_out": ci + timedelta(days=2), "guests": 2,
            "rooms": [{"room_type": self.w["room"].id, "quantity": 1}],
            "guest_full_name": "G", "guest_email": "g@t.dev", "guest_phone": "+447700900123",
        })
        r = self.client.get("/api/properties/", {"check_in": ci.isoformat(), "check_out": (ci + timedelta(days=1)).isoformat()})
        self.assertEqual(r.data["count"], 0)


@skipUnlessDBFeature("has_select_for_update")
class ConcurrencyTests(TransactionTestCase):
    """Two simultaneous instant bookings for the last room: exactly one must succeed (PostgreSQL)."""

    def test_parallel_bookings_do_not_overbook(self):
        w = make_world(instant=True, units=1)
        ci = timezone.localdate() + timedelta(days=20)
        results = []

        def attempt(user):
            client = APIClient()
            client.force_authenticate(user)
            try:
                results.append(client.post("/api/bookings/", payload(w, ci), format="json").status_code)
            finally:
                connection.close()

        threads = [threading.Thread(target=attempt, args=(u,)) for u in (w["guest"], w["guest2"])]
        [t.start() for t in threads]
        [t.join() for t in threads]
        self.assertEqual(sorted(results), [201, 409])
        self.assertEqual(Booking.objects.filter(status="confirmed").count(), 1)
