from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("bookings", views.BookingViewSet, basename="booking")
router.register("owner/bookings", views.OwnerBookingViewSet, basename="owner-booking")

urlpatterns = [
    path("customer/dashboard/", views.CustomerDashboardView.as_view(), name="customer-dashboard"),
    path("owner/dashboard/", views.OwnerDashboardView.as_view(), name="owner-dashboard"),
] + router.urls
