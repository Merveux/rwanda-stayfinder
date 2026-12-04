from rest_framework import serializers

from .models import Destination


class DestinationSerializer(serializers.ModelSerializer):
    cover_image = serializers.SerializerMethodField()
    property_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Destination
        fields = [
            "id", "name", "slug", "province", "tagline", "description", "image", "image_url",
            "cover_image", "latitude", "longitude", "is_featured", "sort_order", "property_count",
        ]
        extra_kwargs = {"image": {"write_only": True, "required": False}, "slug": {"required": False}}

    def get_cover_image(self, obj):
        if obj.image:
            request = self.context.get("request")
            return request.build_absolute_uri(obj.image.url) if request else obj.image.url
        return obj.image_url or None
