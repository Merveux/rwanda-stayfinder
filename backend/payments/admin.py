from django.contrib import admin

from .models import Payment, PaymentEvent


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ["transaction_reference", "booking", "provider", "amount", "currency", "status", "refund_status", "created_at"]
    list_filter = ["provider", "status", "refund_status"]
    search_fields = ["transaction_reference", "provider_reference", "booking__reference"]
    readonly_fields = ["transaction_reference", "provider_reference", "verified_at", "created_at"]


@admin.register(PaymentEvent)
class PaymentEventAdmin(admin.ModelAdmin):
    list_display = ["provider", "event_id", "event_type", "processed", "created_at"]
    list_filter = ["provider", "processed"]
    readonly_fields = ["provider", "event_id", "event_type", "payload", "processed", "created_at"]
