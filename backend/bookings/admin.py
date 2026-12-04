from django.contrib import admin

from .models import Booking, BookingRoom


class BookingRoomInline(admin.TabularInline):
    model = BookingRoom
    extra = 0
    readonly_fields = ["room_type", "quantity", "average_nightly_rate", "line_total"]
    can_delete = False


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    """
    Status changes should normally go through the API (owner/admin dashboards) so availability is
    re-checked and the guest is notified. Editing status here bypasses those checks.
    """

    list_display = ["reference", "property", "guest_full_name", "check_in", "check_out", "status",
                    "booking_mode", "total_amount", "currency", "created_at"]
    list_filter = ["status", "booking_mode", "payment_status", "property__destination"]
    search_fields = ["reference", "guest_full_name", "guest_email", "property__name"]
    readonly_fields = ["reference", "subtotal", "tax_amount", "service_fee_amount", "total_amount", "created_at"]
    inlines = [BookingRoomInline]
    date_hierarchy = "check_in"
