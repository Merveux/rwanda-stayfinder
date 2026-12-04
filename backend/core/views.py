from django.conf import settings
from rest_framework import generics, permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from notifications.services import notify_admins

from .models import NewsletterSubscriber, SiteContent
from .permissions import IsPlatformAdmin
from .serializers import ContactEnquirySerializer, NewsletterSerializer, SiteContentSerializer


class PublicConfigView(APIView):
    """Non-secret settings the frontend needs."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({
            "site_name": "Rwanda Stayfinder",
            "default_currency": "USD",
            "usd_to_rwf_rate": settings.USD_TO_RWF_RATE,
            "rwf_rate_is_indicative": True,
            "payments_enabled": settings.PAYMENTS_ENABLED,
        })


class ContactEnquiryCreateView(generics.CreateAPIView):
    serializer_class = ContactEnquirySerializer
    permission_classes = [permissions.AllowAny]
    throttle_scope = "contact"

    def perform_create(self, serializer):
        user = self.request.user if self.request.user.is_authenticated else None
        enquiry = serializer.save(user=user)
        notify_admins("New enquiry", f"{enquiry.name}: {enquiry.subject}", "/admin/enquiries")


class NewsletterSubscribeView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "contact"

    def post(self, request):
        ser = NewsletterSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        NewsletterSubscriber.objects.update_or_create(email=ser.validated_data["email"].lower(), defaults={"is_active": True})
        return Response({"detail": "Thank you for subscribing."}, status=status.HTTP_201_CREATED)


class SiteContentViewSet(viewsets.ModelViewSet):
    serializer_class = SiteContentSerializer
    lookup_field = "key"
    pagination_class = None

    def get_queryset(self):
        qs = SiteContent.objects.all()
        if not (self.request.user.is_authenticated and self.request.user.is_platform_admin):
            qs = qs.filter(is_published=True)
        return qs

    def get_permissions(self):
        return [permissions.AllowAny()] if self.action in ("list", "retrieve") else [IsPlatformAdmin()]
