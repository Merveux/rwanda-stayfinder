"""
Availability and booking business logic.

Rules
-----
* Inventory per room type per night = RoomInventory.units_available for that date if a row
  exists, otherwise RoomType.total_units.
* Only CONFIRMED and COMPLETED bookings occupy inventory. Pending requests do not, because the
  owner has not accepted them yet; availability is re-checked when they are confirmed.
* Every write that could consume inventory (instant booking, confirming a request) runs inside
  a transaction and takes row locks (SELECT ... FOR UPDATE) on the affected RoomType rows, in a
  fixed order. Two concurrent requests for the same room type therefore run one after the other,
  and the second one sees the first one's booking. This prevents overbooking on PostgreSQL.
"""
import logging
from collections import defaultdict
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from core.exceptions import BookingUnavailable
from notifications.services import notify, notify_admins
from properties.models import Property, RoomInventory, RoomType

from .models import Booking, BookingRoom

logger = logging.getLogger("stayfinder")

MAX_NIGHTS = 60
MAX_ADVANCE_DAYS = 540
CENT = Decimal("0.01")


def money(value):
    return Decimal(value).quantize(CENT, rounding=ROUND_HALF_UP)


def nights_between(check_in, check_out):
    return [check_in + timedelta(days=i) for i in range((check_out - check_in).days)]


def validate_dates(check_in, check_out):
    today = timezone.localdate()
    if check_in < today:
        raise ValidationError({"check_in": "Check-in date cannot be in the past."})
    if check_out <= check_in:
        raise ValidationError({"check_out": "Check-out must be after check-in."})
    if (check_out - check_in).days > MAX_NIGHTS:
        raise ValidationError({"check_out": f"Stays are limited to {MAX_NIGHTS} nights per booking."})
    if (check_in - today).days > MAX_ADVANCE_DAYS:
        raise ValidationError({"check_in": "Bookings can be made up to 18 months in advance."})


def room_availability(room_types, check_in, check_out, exclude_booking_id=None):
    """
    Return {room_type_id: {"available": int, "nightly_rates": [Decimal], "subtotal_per_unit": Decimal}}
    for each room type over the nights [check_in, check_out).
    """
    room_types = list(room_types)
    ids = [rt.id for rt in room_types]
    dates = nights_between(check_in, check_out)

    overrides = {
        (inv.room_type_id, inv.date): inv
        for inv in RoomInventory.objects.filter(room_type_id__in=ids, date__gte=check_in, date__lt=check_out)
    }

    booked = defaultdict(int)  # (room_type_id, date) -> units booked
    rows = BookingRoom.objects.filter(
        room_type_id__in=ids,
        booking__status__in=Booking.HOLDING_STATUSES,
        booking__check_in__lt=check_out,
        booking__check_out__gt=check_in,
    )
    if exclude_booking_id:
        rows = rows.exclude(booking_id=exclude_booking_id)
    for r in rows.values("room_type_id", "quantity", "booking__check_in", "booking__check_out"):
        for d in dates:
            if r["booking__check_in"] <= d < r["booking__check_out"]:
                booked[(r["room_type_id"], d)] += r["quantity"]

    result = {}
    for rt in room_types:
        available, rates = None, []
        for d in dates:
            inv = overrides.get((rt.id, d))
            units = inv.units_available if inv else rt.total_units
            rate = inv.price_override if inv and inv.price_override is not None else rt.price_per_night
            free = max(units - booked[(rt.id, d)], 0)
            available = free if available is None else min(available, free)
            rates.append(Decimal(rate))
        if not rt.is_active:
            available = 0
        result[rt.id] = {
            "available": available or 0,
            "nightly_rates": rates,
            "subtotal_per_unit": money(sum(rates, Decimal("0"))),
        }
    return result


def build_quote(property_obj, check_in, check_out, guests, room_selections, exclude_booking_id=None, lock=False):
    """
    room_selections: list of {"room_type": <uuid>, "quantity": int}
    Returns a dict with line items, totals, and whether everything is available.
    """
    validate_dates(check_in, check_out)
    if not room_selections:
        raise ValidationError({"rooms": "Select at least one room."})

    qty_by_id = defaultdict(int)
    for sel in room_selections:
        q = int(sel.get("quantity", 1))
        if q < 1:
            raise ValidationError({"rooms": "Room quantity must be at least 1."})
        qty_by_id[str(sel["room_type"])] += q

    qs = RoomType.objects.filter(property=property_obj, id__in=list(qty_by_id.keys()), is_active=True).order_by("id")
    if lock:
        qs = qs.select_for_update()
    room_types = list(qs)
    if len(room_types) != len(qty_by_id):
        raise ValidationError({"rooms": "One or more selected rooms do not belong to this property or are unavailable."})

    capacity = sum(rt.max_guests * qty_by_id[str(rt.id)] for rt in room_types)
    if guests < 1:
        raise ValidationError({"guests": "At least one guest is required."})
    if guests > capacity:
        raise ValidationError({"guests": f"The selected rooms sleep up to {capacity} guests. Add rooms or choose a larger room."})

    avail = room_availability(room_types, check_in, check_out, exclude_booking_id)
    lines, subtotal, all_available = [], Decimal("0"), True
    nights = (check_out - check_in).days
    for rt in room_types:
        q = qty_by_id[str(rt.id)]
        a = avail[rt.id]
        line_total = money(a["subtotal_per_unit"] * q)
        ok = a["available"] >= q
        all_available &= ok
        subtotal += line_total
        lines.append({
            "room_type": rt,
            "room_type_id": str(rt.id),
            "room_type_name": rt.name,
            "quantity": q,
            "available_units": a["available"],
            "is_available": ok,
            "average_nightly_rate": money(a["subtotal_per_unit"] / nights),
            "line_total": line_total,
        })

    subtotal = money(subtotal)
    tax = money(subtotal * property_obj.tax_rate / 100)
    fee = money(subtotal * property_obj.service_fee_rate / 100)
    return {
        "currency": property_obj.currency,
        "nights": nights,
        "rooms_count": sum(qty_by_id.values()),
        "lines": lines,
        "subtotal": subtotal,
        "tax_rate": property_obj.tax_rate,
        "tax_amount": tax,
        "service_fee_rate": property_obj.service_fee_rate,
        "service_fee_amount": fee,
        "total_amount": money(subtotal + tax + fee),
        "all_available": all_available,
        "booking_mode": Booking.Mode.INSTANT if property_obj.instant_booking_enabled else Booking.Mode.REQUEST,
        "is_sample_data": property_obj.is_sample_data,
    }


def create_booking(customer, property_obj, data):
    """Create a booking (instant -> confirmed, request -> pending) safely under concurrency."""
    if property_obj.status != Property.Status.APPROVED:
        raise ValidationError({"property": "This property is not accepting bookings."})

    with transaction.atomic():
        duplicate = Booking.objects.filter(
            customer=customer, property=property_obj, check_in=data["check_in"], check_out=data["check_out"],
            status__in=[Booking.Status.PENDING, Booking.Status.CONFIRMED],
        ).exists()
        if duplicate:
            raise ValidationError({"detail": "You already have an active booking for this property on these dates."})

        quote = build_quote(
            property_obj, data["check_in"], data["check_out"], data["guests"], data["rooms"], lock=True
        )
        instant = quote["booking_mode"] == Booking.Mode.INSTANT
        if instant and not quote["all_available"]:
            raise BookingUnavailable("Sorry, the selected rooms are no longer available for these dates.")

        booking = Booking.objects.create(
            customer=customer,
            property=property_obj,
            check_in=data["check_in"],
            check_out=data["check_out"],
            guests=data["guests"],
            rooms_count=quote["rooms_count"],
            nights=quote["nights"],
            guest_full_name=data["guest_full_name"],
            guest_email=data["guest_email"],
            guest_phone=data["guest_phone"],
            guest_country=data.get("guest_country", ""),
            estimated_arrival_time=data.get("estimated_arrival_time", ""),
            special_requests=data.get("special_requests", ""),
            booking_mode=quote["booking_mode"],
            status=Booking.Status.CONFIRMED if instant else Booking.Status.PENDING,
            currency=quote["currency"],
            subtotal=quote["subtotal"],
            tax_amount=quote["tax_amount"],
            service_fee_amount=quote["service_fee_amount"],
            total_amount=quote["total_amount"],
            decided_at=timezone.now() if instant else None,
        )
        BookingRoom.objects.bulk_create([
            BookingRoom(
                booking=booking, room_type=line["room_type"], quantity=line["quantity"],
                average_nightly_rate=line["average_nightly_rate"], line_total=line["line_total"],
            )
            for line in quote["lines"]
        ])

    logger.info("Booking %s created (%s) for %s", booking.reference, booking.status, property_obj.name)
    link = f"/dashboard/bookings/{booking.id}"
    if instant:
        notify(customer, "Booking confirmed",
               f"Your booking {booking.reference} at {property_obj.name} is confirmed.", link, email=True)
    else:
        notify(customer, "Booking request received",
               f"Your request {booking.reference} at {property_obj.name} has been sent. "
               "It is not confirmed until the property accepts it.", link, email=True)
    notify(property_obj.owner, "New booking" if instant else "New booking request",
           f"{booking.guest_full_name} — {booking.check_in} to {booking.check_out} ({booking.reference}).",
           f"/owner/bookings?ref={booking.reference}", email=True)
    notify_admins("New booking", f"{booking.reference} at {property_obj.name} ({booking.status}).", "/admin/bookings")
    return booking


ALLOWED_TRANSITIONS = {
    Booking.Status.PENDING: {Booking.Status.CONFIRMED, Booking.Status.REJECTED, Booking.Status.CANCELLED},
    Booking.Status.CONFIRMED: {Booking.Status.CANCELLED, Booking.Status.COMPLETED},
}


def change_status(booking, new_status, actor, message=""):
    """Owner/admin status change with availability re-check on confirmation."""
    with transaction.atomic():
        booking = Booking.objects.select_for_update().get(pk=booking.pk)
        allowed = ALLOWED_TRANSITIONS.get(booking.status, set())
        if new_status not in allowed:
            raise ValidationError({"status": f"A {booking.status} booking cannot be changed to {new_status}."})

        if new_status == Booking.Status.CONFIRMED:
            selections = [{"room_type": br.room_type_id, "quantity": br.quantity} for br in booking.rooms.all()]
            # Lock room types, then re-check against other confirmed bookings.
            list(RoomType.objects.select_for_update().filter(id__in=[s["room_type"] for s in selections]).order_by("id"))
            avail = room_availability(
                RoomType.objects.filter(id__in=[s["room_type"] for s in selections]),
                booking.check_in, booking.check_out, exclude_booking_id=booking.id,
            )
            for s in selections:
                if avail[s["room_type"]]["available"] < s["quantity"]:
                    raise BookingUnavailable(
                        "Cannot confirm: the rooms are already fully booked for some of these nights. "
                        "Update inventory or reject the request."
                    )

        if new_status == Booking.Status.COMPLETED and booking.check_out > timezone.localdate():
            raise ValidationError({"status": "A booking can only be completed after the check-out date."})

        booking.status = new_status
        booking.decided_by = actor
        booking.decided_at = timezone.now()
        if message:
            booking.owner_message = message
        if new_status == Booking.Status.CANCELLED:
            booking.cancellation_requested = False
        booking.save()

    labels = {
        Booking.Status.CONFIRMED: ("Booking confirmed", "is confirmed"),
        Booking.Status.REJECTED: ("Booking request declined", "was declined by the property"),
        Booking.Status.CANCELLED: ("Booking cancelled", "has been cancelled"),
        Booking.Status.COMPLETED: ("Stay completed", "is complete. We hope you enjoyed your stay — you can now leave a review"),
    }
    title, phrase = labels[new_status]
    body = f"Your booking {booking.reference} at {booking.property.name} {phrase}."
    if message:
        body += f" Message from the property: {message}"
    notify(booking.customer, title, body, f"/dashboard/bookings/{booking.id}", email=True)
    logger.info("Booking %s -> %s by %s", booking.reference, new_status, actor.email)
    return booking


def customer_cancel(booking, reason=""):
    """Pending bookings are cancelled immediately; confirmed bookings become a cancellation request."""
    with transaction.atomic():
        booking = Booking.objects.select_for_update().get(pk=booking.pk)
        if booking.status == Booking.Status.PENDING:
            booking.status = Booking.Status.CANCELLED
            booking.cancellation_reason = reason
            booking.save()
            msg = f"{booking.guest_full_name} cancelled request {booking.reference}."
        elif booking.status == Booking.Status.CONFIRMED:
            if booking.check_in <= timezone.localdate():
                raise ValidationError({"detail": "This stay has already started. Please contact the property directly."})
            if booking.cancellation_requested:
                raise ValidationError({"detail": "A cancellation request is already pending."})
            booking.cancellation_requested = True
            booking.cancellation_reason = reason
            booking.save()
            msg = f"{booking.guest_full_name} requested cancellation of {booking.reference}."
        else:
            raise ValidationError({"detail": f"A {booking.status} booking cannot be cancelled."})
    notify(booking.property.owner, "Cancellation", msg, f"/owner/bookings?ref={booking.reference}", email=True)
    return booking
