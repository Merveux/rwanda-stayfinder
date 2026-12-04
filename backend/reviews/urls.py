from django.urls import path

from .views import PropertyReviewListCreate, RecentReviewsView

urlpatterns = [
    path("reviews/recent/", RecentReviewsView.as_view(), name="recent-reviews"),
    path("properties/<uuid:property_id>/reviews/", PropertyReviewListCreate.as_view(), name="property-reviews"),
]
