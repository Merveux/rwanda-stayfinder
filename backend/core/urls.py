from django.urls import path
from rest_framework.routers import SimpleRouter

from . import admin_api, views

router = SimpleRouter()
router.register("content", views.SiteContentViewSet, basename="site-content")
router.register("admin/users", admin_api.AdminUserViewSet, basename="admin-user")
router.register("admin/properties", admin_api.AdminPropertyViewSet, basename="admin-property")
router.register("admin/bookings", admin_api.AdminBookingViewSet, basename="admin-booking")
router.register("admin/reviews", admin_api.AdminReviewViewSet, basename="admin-review")
router.register("admin/enquiries", admin_api.AdminEnquiryViewSet, basename="admin-enquiry")

urlpatterns = [
    path("config/", views.PublicConfigView.as_view(), name="public-config"),
    path("contact/", views.ContactEnquiryCreateView.as_view(), name="contact"),
    path("newsletter/", views.NewsletterSubscribeView.as_view(), name="newsletter"),
    path("admin/dashboard/", admin_api.AdminDashboardView.as_view(), name="admin-dashboard"),
] + router.urls
