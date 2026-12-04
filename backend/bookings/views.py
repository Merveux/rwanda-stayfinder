from django.db.models import Count, Q, Sum
from django.utils import timezone
from rest_framework import mixins, permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from core.permissions import IsOwnerRole
from notifications.models import Notification
from properties.models import Property, Wishlist

from . import services
from .models import Booking
from .serializers import (
    BookingCreateSerializer, BookingSerializer, CancelSerializer, QuoteRequestSerializer, QuoteSerializer,
    StatusChangeSerializer,
)


def booking_queryset():
    return Booking.objects.select_related("property", "property__destination", "customer").prefetch_related(
        "rooms__room_type", "property__images"
    )


class BookingViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    """
    Customer bookings.
    GET  /api/bookings/?status=pending|confirmed|cancelled|...
    POST /api/bookings/           create (instant => confirmed, request => pending)
    POST /api/bookings/quote/     price & availability check, no booking created
    POST /api/bookings/{id}/cancel/
    """

    serializer_class = BookingSerializer
    permission_classes = [permissions.IsAuthenticated]
    filterset_fields = ["status"]

    def get_throttles(self):
        if self.action == "create":
            self.throttle_scope = "booking"
            from rest_framework.throttling import ScopedRateThrottle
            return [ScopedRateThrottle()]
        return super().get_throttles()

    def get_queryset(self):
        return booking_queryset().filter(customer=self.request.user)

    def create(self, request, *args, **kwargs):
        ser = BookingCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        booking = services.create_booking(request.user, data["property"], data)
        booking = booking_queryset().get(pk=booking.pk)
        return Response(BookingSerializer(booking, context={"request": request}).data, status=201)

    @action(detail=False, methods=["post"], permission_classes=[permissions.AllowAny])
    def quote(self, request):
        ser = QuoteRequestSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        q = services.build_quote(d["property"], d["check_in"], d["check_out"], d["guests"], d["rooms"])
        return Response(QuoteSerializer(q).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        booking = self.get_object()
        ser = CancelSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        booking = services.customer_cancel(booking, ser.validated_data.get("reason", ""))
        return Response(BookingSerializer(booking, context={"request": request}).data)


class OwnerBookingViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Bookings for properties the current owner manages. Admins see all."""

    serializer_class = BookingSerializer
    permission_classes = [IsOwnerRole]
    filterset_fields = ["status", "property", "cancellation_requested"]

    def get_queryset(self):
        qs = booking_queryset()
        if not self.request.user.is_platform_admin:
            qs = qs.filter(property__owner=self.request.user)
        if ref := self.request.query_params.get("ref"):
            qs = qs.filter(reference__iexact=ref)
        return qs

    def _change(self, request, new_status):
        booking = self.get_object()
        ser = StatusChangeSerializer(data={**request.data, "status": new_status})
        ser.is_valid(raise_exception=True)
        booking = services.change_status(booking, new_status, request.user, ser.validated_data.get("message", ""))
        return Response(BookingSerializer(booking_queryset().get(pk=booking.pk), context={"request": request}).data)

    @action(detail=True, methods=["post"])
    def confirm(self, request, pk=None):
        return self._change(request, Booking.Status.CONFIRMED)

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        return self._change(request, Booking.Status.REJECTED)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        return self._change(request, Booking.Status.CANCELLED)

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        return self._change(request, Booking.Status.COMPLETED)


def _status_counts(qs):
    agg = qs.aggregate(
        total=Count("id"),
        pending=Count("id", filter=Q(status="pending")),
        confirmed=Count("id", filter=Q(status="confirmed")),
        cancelled=Count("id", filter=Q(status="cancelled")),
        rejected=Count("id", filter=Q(status="rejected")),
        completed=Count("id", filter=Q(status="completed")),
    )
    return agg


def _revenue_by_currency(qs):
    rows = qs.filter(status__in=Booking.HOLDING_STATUSES).values("currency").annotate(total=Sum("total_amount"))
    return {r["currency"]: r["total"] for r in rows}


class CustomerDashboardView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        qs = Booking.objects.filter(customer=request.user)
        today = timezone.localdate()
        upcoming = booking_queryset().filter(
            customer=request.user, status__in=["pending", "confirmed"], check_out__gte=today
        ).order_by("check_in")[:5]
        return Response({
            "counts": _status_counts(qs),
            "saved_properties": Wishlist.objects.filter(user=request.user).count(),
            "unread_notifications": Notification.objects.filter(user=request.user, is_read=False).count(),
            "upcoming": BookingSerializer(upcoming, many=True, context={"request": request}).data,
        })


class OwnerDashboardView(APIView):
    permission_classes = [IsOwnerRole]

    def get(self, request):
        props = Property.objects.filter(owner=request.user)
        bookings = Booking.objects.filter(property__owner=request.user)
        today = timezone.localdate()
        upcoming = booking_queryset().filter(
            property__owner=request.user, status="confirmed", check_in__gte=today
        ).order_by("check_in")[:5]
        pending = booking_queryset().filter(property__owner=request.user, status="pending").order_by("created_at")[:10]
        return Response({
            "properties": {
                "total": props.count(),
                "approved": props.filter(status="approved").count(),
                "pending": props.filter(status="pending").count(),
                "draft": props.filter(status="draft").count(),
                "rejected": props.filter(status="rejected").count(),
            },
            "bookings": _status_counts(bookings),
            "cancellation_requests": bookings.filter(cancellation_requested=True).count(),
            "estimated_revenue": _revenue_by_currency(bookings),
            "upcoming_arrivals": BookingSerializer(upcoming, many=True, context={"request": request}).data,
            "pending_requests": BookingSerializer(pending, many=True, context={"request": request}).data,
        })
