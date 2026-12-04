"""
Search, filter and sort logic for the public property list. All filtering happens in PostgreSQL,
except the date-availability step, which reuses the booking service so search results and the
booking checkout always agree on what is available.
"""
import math
from datetime import date

from django.db.models import Avg, Count, F, Min, Q
from django.utils import timezone

from .models import Property, RoomType

SORT_OPTIONS = {
    "recommended": [F("is_featured").desc(), F("avg_rating").desc(nulls_last=True), "-created_at"],
    "price_asc": [F("min_price").asc(nulls_last=True), "name"],
    "price_desc": [F("min_price").desc(nulls_last=True), "name"],
    "rating": [F("avg_rating").desc(nulls_last=True), F("review_count").desc()],
    "newest": ["-created_at"],
}

MAX_AVAILABILITY_CANDIDATES = 500


def annotate_listing(qs):
    return qs.annotate(
        min_price=Min("room_types__price_per_night", filter=Q(room_types__is_active=True)),
        avg_rating=Avg("reviews__rating", filter=Q(reviews__is_published=True, reviews__is_verified=True)),
        review_count=Count("reviews", filter=Q(reviews__is_published=True, reviews__is_verified=True), distinct=True),
    )


def _int(v, default=None, lo=None, hi=None):
    try:
        n = int(v)
    except (TypeError, ValueError):
        return default
    if lo is not None and n < lo:
        return lo
    if hi is not None and n > hi:
        return hi
    return n


def _date(v):
    try:
        return date.fromisoformat(v) if v else None
    except ValueError:
        return None


def apply_search(qs, params):
    q = params.get("q", "").strip()
    if q:
        qs = qs.filter(
            Q(name__icontains=q) | Q(short_description__icontains=q) | Q(destination__name__icontains=q)
            | Q(address__icontains=q)
        )

    if dest := params.get("destination"):
        qs = qs.filter(Q(destination__slug=dest) | Q(destination__name__iexact=dest))

    if types := params.get("type"):
        qs = qs.filter(property_type__in=[t.strip() for t in types.split(",") if t.strip()])

    if cat := params.get("category"):
        qs = qs.filter(category__slug=cat)

    if params.get("featured") in ("1", "true"):
        qs = qs.filter(is_featured=True)

    if params.get("instant") in ("1", "true"):
        qs = qs.filter(booking_mode=Property.BookingMode.INSTANT, live_inventory_verified=True)

    # Each amenity must be present (AND). Amenity codes are unique, so each join matches one row.
    if amenities := params.get("amenities"):
        for code in [c.strip() for c in amenities.split(",") if c.strip()]:
            qs = qs.filter(amenities__code=code)

    guests = _int(params.get("guests"), lo=1, hi=50)
    rooms = _int(params.get("rooms"), 1, lo=1, hi=20)
    if guests:
        per_room = math.ceil(guests / rooms)
        qs = qs.filter(room_types__is_active=True, room_types__max_guests__gte=per_room).distinct()

    qs = annotate_listing(qs)

    if (mn := params.get("min_price")) not in (None, ""):
        try:
            qs = qs.filter(min_price__gte=float(mn))
        except ValueError:
            pass
    if (mx := params.get("max_price")) not in (None, ""):
        try:
            qs = qs.filter(min_price__lte=float(mx))
        except ValueError:
            pass

    check_in, check_out = _date(params.get("check_in")), _date(params.get("check_out"))
    if check_in and check_out and check_out > check_in and check_in >= timezone.localdate():
        qs = filter_by_availability(qs, check_in, check_out, guests or 1, rooms)

    sort = params.get("sort", "recommended")
    return qs.order_by(*SORT_OPTIONS.get(sort, SORT_OPTIONS["recommended"]))


def filter_by_availability(qs, check_in, check_out, guests, rooms):
    """Keep properties with enough free rooms (and beds) on every night of the stay."""
    from bookings.services import room_availability  # avoid import cycle

    ids = list(qs.values_list("id", flat=True)[:MAX_AVAILABILITY_CANDIDATES])
    room_types = list(RoomType.objects.filter(property_id__in=ids, is_active=True))
    avail = room_availability(room_types, check_in, check_out) if room_types else {}

    units, beds = {}, {}
    for rt in room_types:
        free = avail[rt.id]["available"]
        units[rt.property_id] = units.get(rt.property_id, 0) + free
        beds[rt.property_id] = beds.get(rt.property_id, 0) + free * rt.max_guests

    ok = [pid for pid in ids if units.get(pid, 0) >= rooms and beds.get(pid, 0) >= guests]
    return qs.filter(id__in=ok)
