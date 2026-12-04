from rest_framework import serializers

from properties.models import Property

from .models import Booking, BookingRoom


class RoomSelectionSerializer(serializers.Serializer):
    room_type = serializers.UUIDField()
    quantity = serializers.IntegerField(min_value=1, max_value=20)


class QuoteRequestSerializer(serializers.Serializer):
    property = serializers.PrimaryKeyRelatedField(queryset=Property.objects.filter(status=Property.Status.APPROVED))
    check_in = serializers.DateField()
    check_out = serializers.DateField()
    guests = serializers.IntegerField(min_value=1, max_value=50)
    rooms = RoomSelectionSerializer(many=True)


class BookingCreateSerializer(QuoteRequestSerializer):
    guest_full_name = serializers.CharField(max_length=150)
    guest_email = serializers.EmailField()
    guest_phone = serializers.RegexField(
        r"^\+[1-9]\d{6,14}$", error_messages={"invalid": "Use international format, e.g. +447700900123."}
    )
    guest_country = serializers.CharField(max_length=100, required=False, allow_blank=True)
    estimated_arrival_time = serializers.CharField(max_length=40, required=False, allow_blank=True)
    special_requests = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    accept_terms = serializers.BooleanField()

    def validate_accept_terms(self, v):
        if not v:
            raise serializers.ValidationError("Please accept the terms and conditions.")
        return v


class QuoteLineSerializer(serializers.Serializer):
    room_type_id = serializers.CharField()
    room_type_name = serializers.CharField()
    quantity = serializers.IntegerField()
    available_units = serializers.IntegerField()
    is_available = serializers.BooleanField()
    average_nightly_rate = serializers.DecimalField(max_digits=10, decimal_places=2)
    line_total = serializers.DecimalField(max_digits=12, decimal_places=2)


class QuoteSerializer(serializers.Serializer):
    currency = serializers.CharField()
    nights = serializers.IntegerField()
    rooms_count = serializers.IntegerField()
    lines = QuoteLineSerializer(many=True)
    subtotal = serializers.DecimalField(max_digits=12, decimal_places=2)
    tax_rate = serializers.DecimalField(max_digits=5, decimal_places=2)
    tax_amount = serializers.DecimalField(max_digits=12, decimal_places=2)
    service_fee_rate = serializers.DecimalField(max_digits=5, decimal_places=2)
    service_fee_amount = serializers.DecimalField(max_digits=12, decimal_places=2)
    total_amount = serializers.DecimalField(max_digits=12, decimal_places=2)
    all_available = serializers.BooleanField()
    booking_mode = serializers.CharField()
    is_sample_data = serializers.BooleanField()


class BookingRoomSerializer(serializers.ModelSerializer):
    room_type_name = serializers.CharField(source="room_type.name", read_only=True)

    class Meta:
        model = BookingRoom
        fields = ["room_type", "room_type_name", "quantity", "average_nightly_rate", "line_total"]


class BookingSerializer(serializers.ModelSerializer):
    rooms = BookingRoomSerializer(many=True, read_only=True)
    property_name = serializers.CharField(source="property.name", read_only=True)
    property_slug = serializers.CharField(source="property.slug", read_only=True)
    property_type = serializers.CharField(source="property.property_type", read_only=True)
    property_destination = serializers.CharField(source="property.destination.name", read_only=True)
    property_contact_email = serializers.SerializerMethodField()
    property_contact_phone = serializers.SerializerMethodField()
    property_cover = serializers.SerializerMethodField()
    is_sample_data = serializers.BooleanField(source="property.is_sample_data", read_only=True)
    has_review = serializers.SerializerMethodField()
    customer_email = serializers.CharField(source="customer.email", read_only=True)

    class Meta:
        model = Booking
        fields = [
            "id", "reference", "property", "property_name", "property_slug", "property_type",
            "property_destination", "property_contact_email", "property_contact_phone", "property_cover",
            "is_sample_data", "check_in", "check_out", "nights", "guests", "rooms_count", "rooms",
            "guest_full_name", "guest_email", "guest_phone", "guest_country", "estimated_arrival_time",
            "special_requests", "booking_mode", "status", "payment_status", "currency", "subtotal",
            "tax_amount", "service_fee_amount", "total_amount", "cancellation_requested",
            "cancellation_reason", "owner_message", "decided_at", "created_at", "has_review", "customer_email",
        ]

    def _show_contact(self, obj):
        # Contact details are shared once the property has accepted the booking.
        return obj.status in (Booking.Status.CONFIRMED, Booking.Status.COMPLETED)

    def get_property_contact_email(self, obj):
        return obj.property.contact_email if self._show_contact(obj) else None

    def get_property_contact_phone(self, obj):
        return obj.property.contact_phone if self._show_contact(obj) else None

    def get_property_cover(self, obj):
        img = obj.property.images.first()
        if not img:
            return None
        if img.image:
            req = self.context.get("request")
            return req.build_absolute_uri(img.image.url) if req else img.image.url
        return img.image_url

    def get_has_review(self, obj):
        return hasattr(obj, "review")


class StatusChangeSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Booking.Status.choices)
    message = serializers.CharField(required=False, allow_blank=True, max_length=1000)


class CancelSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True, max_length=1000)
