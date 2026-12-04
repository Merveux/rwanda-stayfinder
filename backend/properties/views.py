import calendar
import uuid
from datetime import date, timedelta

from django.db import transaction
from django.db.models import Count, ProtectedError, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from bookings.services import build_quote, room_availability
from core.permissions import IsOwnerRole, IsPlatformAdmin, IsPropertyOwnerOrAdmin

from .models import Amenity, Property, PropertyCategory, PropertyImage, RoomInventory, RoomType, Wishlist
from .search import annotate_listing, apply_search
from .serializers import (
    AmenitySerializer, InventoryRangeSerializer, PropertyCategorySerializer, PropertyDetailSerializer,
    PropertyImageSerializer, PropertyListSerializer, PropertyWriteSerializer, RoomInventorySerializer,
    RoomTypeOwnerSerializer, WishlistSerializer,
)

MAX_IMAGES_PER_PROPERTY = 30


def base_property_queryset():
    return Property.objects.select_related("destination", "category", "owner", "owner__owner_profile").prefetch_related(
        "images", "amenities", "room_types__amenities"
    )


class PropertyViewSet(viewsets.ModelViewSet):
    """
    Public search & details of approved properties.

    Query parameters for list: q, destination, type (comma list), category, check_in, check_out,
    guests, rooms, min_price, max_price, amenities (comma list of codes), featured, instant,
    sort (recommended | price_asc | price_desc | rating | newest), page, page_size.

    {id} accepts either the UUID or the slug.
    """

    parser_classes = [JSONParser, MultiPartParser, FormParser]
    filter_backends = []  # search is handled explicitly in properties/search.py

    def get_queryset(self):
        qs = base_property_queryset()
        user = self.request.user
        if self.action == "list":
            return apply_search(qs.filter(status=Property.Status.APPROVED), self.request.query_params)
        visible = Q(status=Property.Status.APPROVED)
        if user.is_authenticated:
            if user.is_platform_admin:
                visible = Q()
            else:
                visible |= Q(owner=user)
        return annotate_listing(qs.filter(visible))

    def get_object(self):
        lookup = self.kwargs["pk"]
        qs = self.get_queryset()
        try:
            uuid.UUID(str(lookup))
            obj = get_object_or_404(qs, pk=lookup)
        except ValueError:
            obj = get_object_or_404(qs, slug=lookup)
        self.check_object_permissions(self.request, obj)
        return obj

    def get_serializer_class(self):
        if self.action == "list":
            return PropertyListSerializer
        if self.action in ("create", "update", "partial_update"):
            return PropertyWriteSerializer
        return PropertyDetailSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve", "availability", "calendar", "quote"):
            return [permissions.AllowAny()]
        return [IsOwnerRole(), IsPropertyOwnerOrAdmin()]

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user, status=Property.Status.DRAFT, is_sample_data=False)

    def perform_update(self, serializer):
        # Owners may choose instant booking, but it only takes effect once an admin sets
        # live_inventory_verified (see Property.instant_booking_enabled).
        prop = serializer.instance
        if prop.status == Property.Status.REJECTED:
            serializer.save(status=Property.Status.DRAFT)
        else:
            serializer.save()

    def create(self, request, *args, **kwargs):
        ser = self.get_serializer(data=request.data)
        ser.is_valid(raise_exception=True)
        self.perform_create(ser)
        return Response(PropertyDetailSerializer(ser.instance, context={"request": request}).data, status=201)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        ser = self.get_serializer(instance, data=request.data, partial=partial)
        ser.is_valid(raise_exception=True)
        self.perform_update(ser)
        return Response(PropertyDetailSerializer(self.get_object(), context={"request": request}).data)

    def destroy(self, request, *args, **kwargs):
        prop = self.get_object()
        try:
            prop.delete()
        except ProtectedError:
            return Response(
                {"detail": "This property has bookings and cannot be deleted. Ask an administrator to suspend it instead."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)

    # -------------------------------------------------------- owner actions
    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        """Owner submits a draft/rejected listing for admin approval."""
        prop = self.get_object()
        if prop.status not in (Property.Status.DRAFT, Property.Status.REJECTED):
            raise ValidationError({"detail": f"A {prop.get_status_display().lower()} listing cannot be submitted."})
        problems = []
        if not prop.images.exists():
            problems.append("Add at least one photo.")
        if not prop.room_types.filter(is_active=True).exists():
            problems.append("Add at least one active room type with a nightly price.")
        if problems:
            raise ValidationError({"detail": " ".join(problems)})
        prop.status = Property.Status.PENDING
        prop.submitted_at = timezone.now()
        prop.rejection_reason = ""
        prop.save(update_fields=["status", "submitted_at", "rejection_reason", "updated_at"])
        from notifications.services import notify_admins
        notify_admins("Property awaiting approval", f"{prop.name} was submitted for review.", "/admin/properties")
        return Response({"status": prop.status})

    @action(detail=True, methods=["get", "post"], url_path="images",
            parser_classes=[MultiPartParser, FormParser, JSONParser])
    def images(self, request, pk=None):
        prop = self.get_object()
        if request.method == "GET":
            return Response(PropertyImageSerializer(prop.images.all(), many=True, context={"request": request}).data)
        if prop.images.count() >= MAX_IMAGES_PER_PROPERTY:
            raise ValidationError({"detail": f"A property can have at most {MAX_IMAGES_PER_PROPERTY} photos."})
        ser = PropertyImageSerializer(data=request.data, context={"request": request})
        ser.is_valid(raise_exception=True)
        with transaction.atomic():
            first = not prop.images.exists()
            img = ser.save(property=prop, is_cover=ser.validated_data.get("is_cover", False) or first)
            if img.is_cover:
                prop.images.exclude(pk=img.pk).update(is_cover=False)
        return Response(PropertyImageSerializer(img, context={"request": request}).data, status=201)

    @action(detail=True, methods=["delete", "patch"], url_path=r"images/(?P<image_id>\d+)")
    def image_detail(self, request, pk=None, image_id=None):
        prop = self.get_object()
        img = get_object_or_404(PropertyImage, pk=image_id, property=prop)
        if request.method == "DELETE":
            img.image.delete(save=False) if img.image else None
            img.delete()
            if not prop.images.filter(is_cover=True).exists() and (nxt := prop.images.first()):
                nxt.is_cover = True
                nxt.save(update_fields=["is_cover"])
            return Response(status=204)
        ser = PropertyImageSerializer(img, data=request.data, partial=True, context={"request": request})
        ser.is_valid(raise_exception=True)
        with transaction.atomic():
            img = ser.save()
            if img.is_cover:
                prop.images.exclude(pk=img.pk).update(is_cover=False)
        return Response(PropertyImageSerializer(img, context={"request": request}).data)

    # -------------------------------------------------------- availability
    @action(detail=True, methods=["get"])
    def availability(self, request, pk=None):
        """Per-room-type availability and pricing for ?check_in=YYYY-MM-DD&check_out=YYYY-MM-DD."""
        prop = self.get_object()
        try:
            ci = date.fromisoformat(request.query_params.get("check_in", ""))
            co = date.fromisoformat(request.query_params.get("check_out", ""))
        except ValueError:
            raise ValidationError({"detail": "Provide check_in and check_out as YYYY-MM-DD."})
        from bookings.services import validate_dates
        validate_dates(ci, co)
        rooms = list(prop.room_types.filter(is_active=True))
        avail = room_availability(rooms, ci, co)
        nights = (co - ci).days
        return Response({
            "check_in": ci, "check_out": co, "nights": nights, "currency": prop.currency,
            "booking_mode": "instant" if prop.instant_booking_enabled else "request",
            "subject_to_confirmation": not prop.instant_booking_enabled,
            "is_sample_data": prop.is_sample_data,
            "rooms": [
                {
                    "room_type_id": str(rt.id), "name": rt.name, "max_guests": rt.max_guests,
                    "available_units": avail[rt.id]["available"],
                    "price_per_unit_for_stay": avail[rt.id]["subtotal_per_unit"],
                    "average_nightly_rate": round(avail[rt.id]["subtotal_per_unit"] / nights, 2),
                }
                for rt in rooms
            ],
        })

    @action(detail=True, methods=["get"])
    def calendar(self, request, pk=None):
        """
        Month view: for each date, total free units across active room types and the lowest rate.
        ?month=YYYY-MM (default current month). Optional ?room_type=<uuid>.
        """
        prop = self.get_object()
        today = timezone.localdate()
        try:
            y, m = map(int, request.query_params.get("month", today.strftime("%Y-%m")).split("-"))
            first = date(y, m, 1)
        except (ValueError, TypeError):
            raise ValidationError({"month": "Use YYYY-MM."})
        last = date(y, m, calendar.monthrange(y, m)[1])
        rooms = prop.room_types.filter(is_active=True)
        if rt_id := request.query_params.get("room_type"):
            rooms = rooms.filter(id=rt_id)
        rooms = list(rooms)
        days = []
        d = first
        while d <= last:
            if d < today or not rooms:
                days.append({"date": d, "available_units": 0, "lowest_rate": None, "past": d < today})
            else:
                a = room_availability(rooms, d, d + timedelta(days=1))
                free = sum(v["available"] for v in a.values())
                rates = [v["subtotal_per_unit"] for v in a.values() if v["available"] > 0]
                days.append({"date": d, "available_units": free, "lowest_rate": min(rates) if rates else None, "past": False})
            d += timedelta(days=1)
        return Response({
            "month": first.strftime("%Y-%m"), "currency": prop.currency,
            "subject_to_confirmation": not prop.instant_booking_enabled,
            "days": days,
        })


class AmenityViewSet(viewsets.ModelViewSet):
    queryset = Amenity.objects.all()
    serializer_class = AmenitySerializer
    pagination_class = None

    def get_permissions(self):
        return [permissions.AllowAny()] if self.action in ("list", "retrieve") else [IsPlatformAdmin()]


class PropertyCategoryViewSet(viewsets.ModelViewSet):
    serializer_class = PropertyCategorySerializer
    pagination_class = None
    lookup_field = "slug"

    def get_queryset(self):
        return PropertyCategory.objects.annotate(
            property_count=Count("properties", filter=Q(properties__status="approved"))
        )

    def get_permissions(self):
        return [permissions.AllowAny()] if self.action in ("list", "retrieve") else [IsPlatformAdmin()]


class WishlistViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    serializer_class = WishlistSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Wishlist.objects.filter(user=self.request.user).select_related(
            "property__destination", "property__category"
        ).prefetch_related("property__images", "property__amenities")

    def create(self, request, *args, **kwargs):
        ser = self.get_serializer(data=request.data)
        ser.is_valid(raise_exception=True)
        item, created = Wishlist.objects.get_or_create(user=request.user, property=ser.validated_data["property"])
        return Response(self.get_serializer(item).data, status=201 if created else 200)

    @action(detail=False, methods=["delete"], url_path=r"property/(?P<property_id>[0-9a-f-]+)")
    def remove_property(self, request, property_id=None):
        self.get_queryset().filter(property_id=property_id).delete()
        return Response(status=204)

    @action(detail=False, methods=["get"])
    def ids(self, request):
        return Response([str(i) for i in self.get_queryset().values_list("property_id", flat=True)])


# ------------------------------------------------------------------ owner area
class OwnerPropertyViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """All of the current owner's listings, in every status."""

    serializer_class = PropertyListSerializer
    permission_classes = [IsOwnerRole]

    def get_queryset(self):
        qs = annotate_listing(base_property_queryset())
        if not self.request.user.is_platform_admin or self.request.query_params.get("mine") == "1":
            qs = qs.filter(owner=self.request.user)
        if st := self.request.query_params.get("status"):
            qs = qs.filter(status=st)
        return qs.order_by("-created_at")


class OwnerRoomTypeViewSet(viewsets.ModelViewSet):
    serializer_class = RoomTypeOwnerSerializer
    permission_classes = [IsOwnerRole]
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    filterset_fields = ["property", "is_active"]
    pagination_class = None

    def get_queryset(self):
        qs = RoomType.objects.select_related("property").prefetch_related("amenities")
        if not self.request.user.is_platform_admin:
            qs = qs.filter(property__owner=self.request.user)
        return qs

    def destroy(self, request, *args, **kwargs):
        rt = self.get_object()
        try:
            rt.delete()
        except ProtectedError:
            rt.is_active = False
            rt.save(update_fields=["is_active"])
            return Response({"detail": "This room type has bookings, so it was deactivated instead of deleted."})
        return Response(status=204)


class OwnerInventoryViewSet(viewsets.GenericViewSet):
    """
    GET  /api/owner/inventory/?room_type=<uuid>&start=YYYY-MM-DD&end=YYYY-MM-DD
         -> daily units, booked units, free units and rate.
    POST /api/owner/inventory/  {room_type, start_date, end_date, units_available, price_override?, note?, clear?}
         -> set (or clear) overrides for each date in the inclusive range.
    """

    permission_classes = [IsOwnerRole]
    serializer_class = InventoryRangeSerializer

    def _room_type(self, rt_id):
        qs = RoomType.objects.select_related("property")
        if not self.request.user.is_platform_admin:
            qs = qs.filter(property__owner=self.request.user)
        return get_object_or_404(qs, pk=rt_id)

    def list(self, request):
        rt = self._room_type(request.query_params.get("room_type"))
        try:
            start = date.fromisoformat(request.query_params.get("start") or timezone.localdate().isoformat())
            end = date.fromisoformat(request.query_params.get("end") or (start + timedelta(days=30)).isoformat())
        except ValueError:
            raise ValidationError({"detail": "Dates must be YYYY-MM-DD."})
        if end < start or (end - start).days > 120:
            raise ValidationError({"detail": "Choose a range of up to 120 days."})
        overrides = {i.date: i for i in RoomInventory.objects.filter(room_type=rt, date__range=(start, end))}
        out, d = [], start
        while d <= end:
            a = room_availability([rt], d, d + timedelta(days=1))[rt.id]
            inv = overrides.get(d)
            capacity = inv.units_available if inv else rt.total_units
            out.append({
                "date": d, "capacity": capacity, "free": a["available"], "booked": max(capacity - a["available"], 0),
                "rate": a["subtotal_per_unit"], "override": bool(inv), "note": inv.note if inv else "",
            })
            d += timedelta(days=1)
        return Response({"room_type": str(rt.id), "total_units": rt.total_units, "currency": rt.property.currency, "days": out})

    def create(self, request):
        ser = InventoryRangeSerializer(data=request.data, context={"request": request})
        ser.is_valid(raise_exception=True)
        v = ser.validated_data
        rt = v["room_type"]
        days = (v["end_date"] - v["start_date"]).days + 1
        dates = [v["start_date"] + timedelta(days=i) for i in range(days)]
        with transaction.atomic():
            if v.get("clear"):
                RoomInventory.objects.filter(room_type=rt, date__in=dates).delete()
            else:
                for d in dates:
                    RoomInventory.objects.update_or_create(
                        room_type=rt, date=d,
                        defaults={"units_available": v["units_available"], "price_override": v.get("price_override"),
                                  "note": v.get("note", "")},
                    )
        return Response({"updated_dates": days})
