from django.urls import path

from . import views

urlpatterns = [
    path("config/", views.PaymentConfigView.as_view(), name="payment-config"),
    path("initiate/", views.InitiatePaymentView.as_view(), name="payment-initiate"),
    path("mine/", views.MyPaymentsView.as_view(), name="my-payments"),
    path("webhooks/<str:provider_code>/", views.webhook, name="payment-webhook"),
]
