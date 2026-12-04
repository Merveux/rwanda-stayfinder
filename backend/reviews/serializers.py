from rest_framework import serializers

from bookings.models import Booking

from .models import Review


class ReviewSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    author_country = serializers.CharField(source="author.country", read_only=True)
    booking = serializers.PrimaryKeyRelatedField(queryset=Booking.objects.all(), write_only=True)
    stay_month = serializers.SerializerMethodField()
    property_name = serializers.CharField(source="property.name", read_only=True)

    class Meta:
        model = Review
        fields = [
            "id", "booking", "property_name", "rating", "title", "comment", "author_name", "author_country",
            "stay_month", "is_verified", "owner_reply", "created_at",
        ]
        read_only_fields = ["id", "is_verified", "owner_reply", "created_at"]

    def get_author_name(self, obj):
        parts = (obj.author.full_name or "Guest").split()
        return parts[0] + (f" {parts[-1][0]}." if len(parts) > 1 else "")

    def get_stay_month(self, obj):
        return obj.booking.check_in.strftime("%B %Y")

    def validate(self, attrs):
        request = self.context["request"]
        prop = self.context["property"]
        booking = attrs["booking"]
        if booking.customer_id != request.user.id:
            raise serializers.ValidationError({"booking": "You can only review your own stays."})
        if booking.property_id != prop.id:
            raise serializers.ValidationError({"booking": "This booking is for a different property."})
        if booking.status != Booking.Status.COMPLETED:
            raise serializers.ValidationError({"booking": "You can review a property after your stay is completed."})
        if Review.objects.filter(booking=booking).exists():
            raise serializers.ValidationError({"booking": "You have already reviewed this stay."})
        return attrs


class AdminReviewSerializer(ReviewSerializer):
    """Admins can only publish/hide reviews and edit the owner reply; content stays as the guest wrote it."""

    booking = serializers.PrimaryKeyRelatedField(read_only=True)

    def validate(self, attrs):
        return attrs

    class Meta(ReviewSerializer.Meta):
        fields = ReviewSerializer.Meta.fields + ["is_published"]
        read_only_fields = ["id", "is_verified", "created_at", "booking", "rating", "title", "comment"]
