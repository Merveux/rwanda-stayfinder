import secrets
import uuid

from django.conf import settings
from django.db import models
from django.db.models import F, Q


def generate_reference():
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no ambiguous characters
    return "RSF-" + "".join(secrets.choice(alphabet) for _ in range(8))


class Booking(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        CONFIRMED = "confirmed", "Confirmed"
        REJECTED = "rejected", "Rejected"
        CANCELLED = "cancelled", "Cancelled"
        COMPLETED = "completed", "Completed"

    class Mode(models.TextChoices):
        INSTANT = "instant", "Instant booking"
        REQUEST = "request", "Booking request"

    class PaymentStatus(models.TextChoices):
        UNPAID = "unpaid", "Unpaid (pay at property / pending)"
        PAID = "paid", "Paid"
        PARTIALLY_REFUNDED = "partially_refunded", "Partially refunded"
        REFUNDED = "refunded", "Refunded"

    # Statuses that occupy room inventory.
    HOLDING_STATUSES = (Status.CONFIRMED, Status.COMPLETED)

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    reference = models.CharField(max_length=20, unique=True, default=generate_reference, editable=False)
    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="bookings")
    property = models.ForeignKey("properties.Property", on_delete=models.PROTECT, related_name="bookings")

    check_in = models.DateField()
    check_out = models.DateField()
    guests = models.PositiveSmallIntegerField()
    rooms_count = models.PositiveSmallIntegerField(default=1)
    nights = models.PositiveSmallIntegerField()

    guest_full_name = models.CharField(max_length=150)
    guest_email = models.EmailField()
    guest_phone = models.CharField(max_length=32)
    guest_country = models.CharField(max_length=100, blank=True)
    estimated_arrival_time = models.CharField(max_length=40, blank=True)
    special_requests = models.TextField(blank=True, max_length=2000)

    booking_mode = models.CharField(max_length=10, choices=Mode.choices)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING, db_index=True)
    payment_status = models.CharField(max_length=20, choices=PaymentStatus.choices, default=PaymentStatus.UNPAID)

    currency = models.CharField(max_length=3)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    tax_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    service_fee_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)

    cancellation_requested = models.BooleanField(default=False)
    cancellation_reason = models.TextField(blank=True)
    owner_message = models.TextField(blank=True, help_text="Message from the property to the guest.")
    decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    decided_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["property", "status"]),
            models.Index(fields=["check_in", "check_out"]),
        ]
        constraints = [
            models.CheckConstraint(condition=Q(check_out__gt=F("check_in")), name="booking_checkout_after_checkin"),
            models.CheckConstraint(condition=Q(guests__gte=1), name="booking_at_least_one_guest"),
            models.CheckConstraint(condition=Q(total_amount__gte=0), name="booking_total_non_negative"),
        ]

    def __str__(self):
        return f"{self.reference} — {self.property} ({self.status})"


class BookingRoom(models.Model):
    booking = models.ForeignKey(Booking, on_delete=models.CASCADE, related_name="rooms")
    room_type = models.ForeignKey("properties.RoomType", on_delete=models.PROTECT, related_name="booking_rooms")
    quantity = models.PositiveSmallIntegerField()
    average_nightly_rate = models.DecimalField(max_digits=10, decimal_places=2)
    line_total = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["booking", "room_type"], name="unique_room_type_per_booking"),
            models.CheckConstraint(condition=Q(quantity__gte=1), name="booking_room_quantity_positive"),
        ]

    def __str__(self):
        return f"{self.quantity} × {self.room_type.name}"
