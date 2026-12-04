import secrets
import uuid

from django.db import models


def generate_tx_reference():
    return "RSFPAY-" + secrets.token_hex(6).upper()


class Payment(models.Model):
    """
    One payment attempt for a booking. Card numbers / CVV are NEVER stored: card data is entered on
    the provider's hosted page or SDK, and we only keep the provider's references and status.
    """

    class Provider(models.TextChoices):
        MANUAL = "manual", "Manual / pay at property"
        STRIPE = "stripe", "Stripe"
        FLUTTERWAVE = "flutterwave", "Flutterwave"
        PAYPAL = "paypal", "PayPal"
        MOBILE_MONEY = "mobile_money", "Mobile Money"

    class Status(models.TextChoices):
        INITIATED = "initiated", "Initiated"
        PENDING = "pending", "Pending"
        SUCCEEDED = "succeeded", "Succeeded"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"

    class RefundStatus(models.TextChoices):
        NONE = "none", "No refund"
        REQUESTED = "requested", "Refund requested"
        PARTIAL = "partial", "Partially refunded"
        FULL = "full", "Fully refunded"
        FAILED = "failed", "Refund failed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    booking = models.ForeignKey("bookings.Booking", on_delete=models.PROTECT, related_name="payments")
    provider = models.CharField(max_length=20, choices=Provider.choices)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=3)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.INITIATED, db_index=True)
    transaction_reference = models.CharField(max_length=40, unique=True, default=generate_tx_reference)
    provider_reference = models.CharField(max_length=120, blank=True, db_index=True)
    checkout_url = models.URLField(blank=True)
    receipt_number = models.CharField(max_length=40, blank=True)
    receipt_url = models.URLField(blank=True)
    refund_status = models.CharField(max_length=12, choices=RefundStatus.choices, default=RefundStatus.NONE)
    refunded_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    failure_reason = models.CharField(max_length=255, blank=True)
    verified_at = models.DateTimeField(null=True, blank=True, help_text="When a signed webhook confirmed the status.")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.transaction_reference} {self.amount} {self.currency} ({self.status})"


class PaymentEvent(models.Model):
    """Raw webhook events, stored for auditing and idempotency."""

    provider = models.CharField(max_length=20)
    event_id = models.CharField(max_length=120)
    event_type = models.CharField(max_length=120, blank=True)
    payload = models.JSONField()
    processed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["provider", "event_id"], name="unique_provider_event")]

    def __str__(self):
        return f"{self.provider}:{self.event_id}"
