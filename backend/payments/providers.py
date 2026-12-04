"""
Payment provider abstraction.

v1 ships with online payments DISABLED (PAYMENTS_ENABLED=false). Bookings are made as requests
with payment arranged later. To activate a provider:

1. Put its credentials in backend/.env (see .env.example):
   - Stripe:       STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET
   - Flutterwave:  FLUTTERWAVE_SECRET_KEY, FLUTTERWAVE_WEBHOOK_HASH  (also covers Mobile Money: MTN/Airtel RW)
   - PayPal:       PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_WEBHOOK_ID
2. Implement `create_checkout` with the provider's SDK/HTTP API (marked TODO below).
3. Register the webhook URL in the provider dashboard:
   https://<api-domain>/api/payments/webhooks/<provider>/
4. Set PAYMENTS_ENABLED=true.

Webhook signature verification is implemented here and must pass before any payment is marked
successful. The frontend is never trusted to report a payment as paid.
"""
import hashlib
import hmac
import json
import time

from django.conf import settings


class ProviderNotConfigured(Exception):
    pass


class InvalidSignature(Exception):
    pass


class BaseProvider:
    code = ""
    required_settings = ()

    def is_configured(self):
        return all(getattr(settings, s, "") for s in self.required_settings)

    def ensure_configured(self):
        if not settings.PAYMENTS_ENABLED:
            raise ProviderNotConfigured("Online payments are not enabled on this platform yet.")
        if not self.is_configured():
            raise ProviderNotConfigured(f"{self.code} is not configured. Add its credentials to backend/.env.")

    def create_checkout(self, payment):
        """Return a hosted checkout URL and provider reference. Implement per provider."""
        raise NotImplementedError

    def verify_webhook(self, request):
        """Verify signature and return (event_id, event_type, payload_dict)."""
        raise NotImplementedError

    def interpret(self, payload):
        """Return (provider_reference_or_tx_ref, new_status) from a verified payload."""
        raise NotImplementedError


class StripeProvider(BaseProvider):
    code = "stripe"
    required_settings = ("STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET")
    tolerance_seconds = 300

    def create_checkout(self, payment):
        self.ensure_configured()
        # TODO: pip install stripe, then:
        # stripe.api_key = settings.STRIPE_SECRET_KEY
        # session = stripe.checkout.Session.create(
        #     mode="payment",
        #     line_items=[{"price_data": {"currency": payment.currency.lower(),
        #                  "unit_amount": int(payment.amount * 100),
        #                  "product_data": {"name": f"Booking {payment.booking.reference}"}}, "quantity": 1}],
        #     client_reference_id=payment.transaction_reference,
        #     success_url=f"{settings.FRONTEND_URL}/booking/confirmation/{payment.booking_id}?paid=1",
        #     cancel_url=f"{settings.FRONTEND_URL}/dashboard/bookings/{payment.booking_id}",
        # )
        # return session.url, session.id
        raise ProviderNotConfigured("Stripe checkout is not implemented yet. See payments/providers.py.")

    def verify_webhook(self, request):
        header = request.headers.get("Stripe-Signature", "")
        parts = dict(p.split("=", 1) for p in header.split(",") if "=" in p)
        timestamp, signature = parts.get("t"), parts.get("v1")
        if not timestamp or not signature:
            raise InvalidSignature("Missing Stripe signature.")
        if abs(time.time() - int(timestamp)) > self.tolerance_seconds:
            raise InvalidSignature("Stripe signature timestamp outside tolerance.")
        signed = f"{timestamp}.".encode() + request.body
        expected = hmac.new(settings.STRIPE_WEBHOOK_SECRET.encode(), signed, hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected, signature):
            raise InvalidSignature("Invalid Stripe signature.")
        payload = json.loads(request.body)
        return payload.get("id", ""), payload.get("type", ""), payload

    def interpret(self, payload):
        obj = payload.get("data", {}).get("object", {})
        ref = obj.get("client_reference_id") or obj.get("metadata", {}).get("transaction_reference", "")
        status = {
            "checkout.session.completed": "succeeded",
            "checkout.session.expired": "cancelled",
            "payment_intent.payment_failed": "failed",
        }.get(payload.get("type"))
        return ref, status


class FlutterwaveProvider(BaseProvider):
    code = "flutterwave"
    required_settings = ("FLUTTERWAVE_SECRET_KEY", "FLUTTERWAVE_WEBHOOK_HASH")

    def create_checkout(self, payment):
        self.ensure_configured()
        # TODO: POST https://api.flutterwave.com/v3/payments with Authorization: Bearer <secret>
        # body: tx_ref=payment.transaction_reference, amount, currency, redirect_url, customer{email,name},
        # payment_options="card,mobilemoneyrwanda". Return (data.link, tx_ref).
        raise ProviderNotConfigured("Flutterwave checkout is not implemented yet. See payments/providers.py.")

    def verify_webhook(self, request):
        sent = request.headers.get("verif-hash", "")
        if not sent or not hmac.compare_digest(sent, settings.FLUTTERWAVE_WEBHOOK_HASH):
            raise InvalidSignature("Invalid Flutterwave verif-hash.")
        payload = json.loads(request.body)
        data = payload.get("data", {})
        # Best practice: also call GET /v3/transactions/{id}/verify before trusting amount/currency.
        return str(data.get("id", "")), payload.get("event", ""), payload

    def interpret(self, payload):
        data = payload.get("data", {})
        status = {"successful": "succeeded", "failed": "failed", "cancelled": "cancelled"}.get(data.get("status"))
        return data.get("tx_ref", ""), status


class PayPalProvider(BaseProvider):
    code = "paypal"
    required_settings = ("PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET", "PAYPAL_WEBHOOK_ID")

    def create_checkout(self, payment):
        self.ensure_configured()
        # TODO: create an order via /v2/checkout/orders and return the approve link.
        raise ProviderNotConfigured("PayPal checkout is not implemented yet. See payments/providers.py.")

    def verify_webhook(self, request):
        # PayPal signatures must be verified by calling /v1/notifications/verify-webhook-signature
        # with the transmission headers and PAYPAL_WEBHOOK_ID. Until implemented, reject everything.
        raise InvalidSignature("PayPal webhook verification is not implemented yet.")

    def interpret(self, payload):
        res = payload.get("resource", {})
        status = {"PAYMENT.CAPTURE.COMPLETED": "succeeded", "PAYMENT.CAPTURE.DENIED": "failed"}.get(payload.get("event_type"))
        return res.get("custom_id", ""), status


PROVIDERS = {p.code: p for p in (StripeProvider(), FlutterwaveProvider(), PayPalProvider())}
# Mobile Money in Rwanda (MTN MoMo, Airtel Money) is routed through Flutterwave.
PROVIDERS["mobile_money"] = PROVIDERS["flutterwave"]


def get_provider(code):
    try:
        return PROVIDERS[code]
    except KeyError:
        raise ProviderNotConfigured(f"Unknown payment provider '{code}'.")
