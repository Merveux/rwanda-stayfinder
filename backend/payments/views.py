import logging

from django.conf import settings
from django.db import IntegrityError, transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from rest_framework import permissions, serializers, status
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.response import Response
from rest_framework.views import APIView

from bookings.models import Booking

from .models import Payment, PaymentEvent
from .providers import PROVIDERS, InvalidSignature, ProviderNotConfigured, get_provider

logger = logging.getLogger("stayfinder")


class PaymentSerializer(serializers.ModelSerializer):
    booking_reference = serializers.CharField(source="booking.reference", read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id", "booking", "booking_reference", "provider", "amount", "currency", "status",
            "transaction_reference", "receipt_number", "receipt_url", "refund_status", "refunded_amount",
            "created_at",
        ]


class PaymentConfigView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({
            "payments_enabled": settings.PAYMENTS_ENABLED,
            "providers": [code for code, p in PROVIDERS.items() if settings.PAYMENTS_ENABLED and p.is_configured()],
        })


class InitiatePaymentView(APIView):
    """Create a payment record and return the provider's hosted checkout URL."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        booking = get_object_or_404(Booking, pk=request.data.get("booking"), customer=request.user)
        if booking.status != Booking.Status.CONFIRMED:
            return Response({"detail": "Payment is only possible once the booking is confirmed."}, status=400)
        if booking.payment_status == Booking.PaymentStatus.PAID:
            return Response({"detail": "This booking is already paid."}, status=400)
        try:
            provider = get_provider(request.data.get("provider", ""))
            provider.ensure_configured()
            payment = Payment.objects.create(
                booking=booking, provider=provider.code, amount=booking.total_amount, currency=booking.currency,
            )
            url, provider_ref = provider.create_checkout(payment)
        except ProviderNotConfigured as e:
            return Response({"detail": str(e)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        payment.checkout_url, payment.provider_reference, payment.status = url, provider_ref, Payment.Status.PENDING
        payment.save()
        return Response({"payment": PaymentSerializer(payment).data, "checkout_url": url}, status=201)


class MyPaymentsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        qs = Payment.objects.filter(booking__customer=request.user).select_related("booking")
        return Response(PaymentSerializer(qs, many=True).data)


@csrf_exempt
@api_view(["POST"])
@authentication_classes([])
@permission_classes([permissions.AllowAny])
@throttle_classes([])
def webhook(request, provider_code):
    """Server-to-server webhook. Status changes happen ONLY here, after signature verification."""
    try:
        provider = get_provider(provider_code)
        if not provider.is_configured():
            return Response({"detail": "Provider not configured."}, status=503)
        event_id, event_type, payload = provider.verify_webhook(request)
    except (InvalidSignature, ProviderNotConfigured, ValueError) as e:
        logger.warning("Rejected %s webhook: %s", provider_code, e)
        return Response({"detail": "Invalid webhook."}, status=400)

    try:
        with transaction.atomic():
            event = PaymentEvent.objects.create(provider=provider.code, event_id=event_id or timezone.now().isoformat(),
                                                event_type=event_type, payload=payload)
            ref, new_status = provider.interpret(payload)
            if ref and new_status:
                payment = Payment.objects.select_for_update().filter(transaction_reference=ref).first()
                if payment and payment.status != Payment.Status.SUCCEEDED:
                    payment.status = new_status
                    payment.verified_at = timezone.now()
                    if new_status == Payment.Status.SUCCEEDED:
                        payment.receipt_number = payment.receipt_number or f"RCPT-{payment.transaction_reference[-8:]}"
                        Booking.objects.filter(pk=payment.booking_id).update(payment_status=Booking.PaymentStatus.PAID)
                    payment.save()
            event.processed = True
            event.save(update_fields=["processed"])
    except IntegrityError:
        return Response({"detail": "Duplicate event ignored."})  # idempotent
    return Response({"received": True})
