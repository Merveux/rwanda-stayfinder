from rest_framework import serializers

from .models import ContactEnquiry, NewsletterSubscriber, SiteContent


class ContactEnquirySerializer(serializers.ModelSerializer):
    property_name = serializers.CharField(source="property.name", read_only=True, default=None)

    class Meta:
        model = ContactEnquiry
        fields = ["id", "name", "email", "phone", "subject", "message", "property", "property_name",
                  "status", "admin_notes", "created_at"]
        read_only_fields = ["id", "status", "admin_notes", "created_at"]


class AdminEnquirySerializer(ContactEnquirySerializer):
    class Meta(ContactEnquirySerializer.Meta):
        read_only_fields = ["id", "name", "email", "phone", "subject", "message", "property", "created_at"]


class NewsletterSerializer(serializers.ModelSerializer):
    class Meta:
        model = NewsletterSubscriber
        fields = ["email"]
        extra_kwargs = {"email": {"validators": []}}


class SiteContentSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteContent
        fields = ["id", "key", "title", "body", "data", "is_published", "updated_at"]
