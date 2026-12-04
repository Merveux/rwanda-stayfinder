from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions

from properties.models import Property

from .models import Review
from .serializers import ReviewSerializer


class PropertyReviewListCreate(generics.ListCreateAPIView):
    """GET: published verified reviews. POST: customer reviews a completed stay."""

    serializer_class = ReviewSerializer

    def get_property(self):
        return get_object_or_404(Property, pk=self.kwargs["property_id"], status=Property.Status.APPROVED)

    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def get_queryset(self):
        return (
            Review.objects.filter(property_id=self.kwargs["property_id"], is_published=True, is_verified=True)
            .select_related("author", "booking")
        )

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        if self.request.method == "POST":
            ctx["property"] = self.get_property()
        return ctx

    def perform_create(self, serializer):
        serializer.save(author=self.request.user, property=self.get_property(), is_verified=True)


class RecentReviewsView(generics.ListAPIView):
    """Latest published, verified reviews for homepage testimonials. Empty until real guests review."""

    serializer_class = ReviewSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None

    def get_queryset(self):
        return (
            Review.objects.filter(is_published=True, is_verified=True, rating__gte=4, property__status="approved")
            .select_related("author", "booking", "property")[:6]
        )
