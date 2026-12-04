"""Endpoints for the React admin interface. Every view requires IsPlatformAdmin."""
from django.contrib.auth import get_user_model
from django.db.models import Count, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.serializers import UserSerializer
from bookings.models import Booking
from bookings.serializers import BookingSerializer, StatusChangeSerializer
from bookings.services import change_status
from bookings.views import booking_queryset
from notifications.services import notify
from properties.models import Property
from properties.search import annotate_listing
from properties.serializers import PropertyListSerializer
from properties.views import base_property_queryset
from reviews.models import Review
from reviews.serializers import AdminReviewSerializer

from .models import ContactEnquiry
from .permissions import IsPlatformAdmin
from .serializers import AdminEnquirySerializer

User = get_user_model()


class AdminDashboardView(APIView):
    permission_classes = [IsPlatformAdmin]

    def get(self, request):
        b = Booking.objects.aggregate(
            total=Count("id"),
            pending=Count("id", filter=Q(status="pending")),
            confirmed=Count("id", filter=Q(status="confirmed")),
            cancelled=Count("id", filter=Q(status="cancelled")),
            completed=Count("id", filter=Q(status="completed")),
            rejected=Count("id", filter=Q(status="rejected")),
        )
        revenue = {
            r["currency"]: r["total"]
            for r in Booking.objects.filter(status__in=Booking.HOLDING_STATUSES)
            .values("currency").annotate(total=Sum("total_amount"))
        }
        recent = booking_queryset().order_by("-created_at")[:8]
        return Response({
            "customers": User.objects.filter(role="customer").count(),
            "owners": User.objects.filter(role="owner").count(),
            "properties": Property.objects.count(),
            "approved_properties": Property.objects.filter(status="approved").count(),
            "pending_properties": Property.objects.filter(status="pending").count(),
            "bookings": b,
            "estimated_revenue": revenue,
            "open_enquiries": ContactEnquiry.objects.exclude(status="resolved").count(),
            "recent_bookings": BookingSerializer(recent, many=True, context={"request": request}).data,
        })


class AdminUserSerializer(UserSerializer):
    class Meta(UserSerializer.Meta):
        fields = UserSerializer.Meta.fields + ["is_active"]
        read_only_fields = ["id", "email", "date_joined", "role"]


class AdminUserViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    serializer_class = AdminUserSerializer
    permission_classes = [IsPlatformAdmin]
    filterset_fields = ["role", "is_active"]

    def get_queryset(self):
        qs = User.objects.select_related("customer_profile", "owner_profile").order_by("-created_at")
        if q := self.request.query_params.get("q"):
            qs = qs.filter(Q(email__icontains=q) | Q(full_name__icontains=q))
        return qs

    def perform_update(self, serializer):
        if serializer.instance == self.request.user and serializer.validated_data.get("is_active") is False:
            raise ValidationError({"detail": "You cannot deactivate your own account."})
        serializer.save()

    @action(detail=True, methods=["post"], url_path="verify-owner")
    def verify_owner(self, request, pk=None):
        user = self.get_object()
        prof = getattr(user, "owner_profile", None)
        if not prof:
            raise ValidationError({"detail": "This user is not a property owner."})
        prof.is_verified = bool(request.data.get("verified", True))
        prof.save(update_fields=["is_verified"])
        return Response(self.get_serializer(user).data)


class ModerationSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True, max_length=2000)


class AdminPropertyViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = PropertyListSerializer
    permission_classes = [IsPlatformAdmin]

    def get_queryset(self):
        qs = annotate_listing(base_property_queryset()).order_by("-created_at")
        if st := self.request.query_params.get("status"):
            qs = qs.filter(status=st)
        if q := self.request.query_params.get("q"):
            qs = qs.filter(Q(name__icontains=q) | Q(owner__email__icontains=q))
        return qs

    @action(detail=False, methods=["get"])
    def pending(self, request):
        qs = self.get_queryset().filter(status=Property.Status.PENDING).order_by("submitted_at")
        page = self.paginate_queryset(qs)
        return self.get_paginated_response(self.get_serializer(page, many=True).data)

    def _prop(self, pk):
        return get_object_or_404(Property, pk=pk)

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        prop = self._prop(pk)
        if prop.status not in (Property.Status.PENDING, Property.Status.REJECTED, Property.Status.SUSPENDED):
            raise ValidationError({"detail": f"Cannot approve a {prop.status} property."})
        prop.status, prop.approved_at, prop.rejection_reason = Property.Status.APPROVED, timezone.now(), ""
        prop.save(update_fields=["status", "approved_at", "rejection_reason", "updated_at"])
        notify(prop.owner, "Property approved", f"{prop.name} is now live on Rwanda Stayfinder.", "/owner/properties", email=True)
        return Response({"status": prop.status})

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        prop = self._prop(pk)
        ser = ModerationSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        reason = ser.validated_data.get("reason", "").strip()
        if not reason:
            raise ValidationError({"reason": "Explain what the owner needs to change."})
        prop.status, prop.rejection_reason = Property.Status.REJECTED, reason
        prop.save(update_fields=["status", "rejection_reason", "updated_at"])
        notify(prop.owner, "Property needs changes", f"{prop.name} was not approved: {reason}", "/owner/properties", email=True)
        return Response({"status": prop.status})

    @action(detail=True, methods=["post"])
    def suspend(self, request, pk=None):
        prop = self._prop(pk)
        prop.status = Property.Status.SUSPENDED
        prop.save(update_fields=["status", "updated_at"])
        return Response({"status": prop.status})

    @action(detail=True, methods=["post"], url_path="settings")
    def listing_settings(self, request, pk=None):
        """Toggle is_featured and live_inventory_verified (enables instant booking if owner chose it)."""
        prop = self._prop(pk)
        for field in ("is_featured", "live_inventory_verified"):
            if field in request.data:
                setattr(prop, field, bool(request.data[field]) and str(request.data[field]).lower() not in ("false", "0"))
        prop.save()
        return Response({"is_featured": prop.is_featured, "live_inventory_verified": prop.live_inventory_verified})


class AdminBookingViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = BookingSerializer
    permission_classes = [IsPlatformAdmin]
    filterset_fields = ["status", "property", "booking_mode", "cancellation_requested"]

    def get_queryset(self):
        qs = booking_queryset()
        if q := self.request.query_params.get("q"):
            qs = qs.filter(Q(reference__icontains=q) | Q(guest_full_name__icontains=q) | Q(guest_email__icontains=q))
        return qs

    @action(detail=True, methods=["post"], url_path="status")
    def set_status(self, request, pk=None):
        ser = StatusChangeSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        booking = change_status(self.get_object(), ser.validated_data["status"], request.user,
                                ser.validated_data.get("message", ""))
        return Response(BookingSerializer(booking_queryset().get(pk=booking.pk), context={"request": request}).data)


class AdminReviewViewSet(mixins.ListModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    serializer_class = AdminReviewSerializer
    permission_classes = [IsPlatformAdmin]
    filterset_fields = ["is_published", "property"]
    queryset = Review.objects.select_related("property", "author", "booking")


class AdminEnquiryViewSet(mixins.ListModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    serializer_class = AdminEnquirySerializer
    permission_classes = [IsPlatformAdmin]
    filterset_fields = ["status"]
    queryset = ContactEnquiry.objects.select_related("property")
