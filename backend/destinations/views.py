from django.db.models import Count, Q
from rest_framework import permissions, viewsets

from core.permissions import IsPlatformAdmin

from .models import Destination
from .serializers import DestinationSerializer


class DestinationViewSet(viewsets.ModelViewSet):
    """Public list/detail. Create/update/delete for administrators only."""

    serializer_class = DestinationSerializer
    lookup_field = "slug"
    pagination_class = None
    filterset_fields = ["is_featured"]

    def get_queryset(self):
        return Destination.objects.annotate(
            property_count=Count("properties", filter=Q(properties__status="approved"), distinct=True)
        )

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.AllowAny()]
        return [IsPlatformAdmin()]
