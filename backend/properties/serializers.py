from rest_framework import serializers

from destinations.models import Destination

from .models import Amenity, Property, PropertyCategory, PropertyImage, RoomInventory, RoomType, Wishlist


def absolute_media(request, filefield, fallback_url=""):
    if filefield:
        return request.build_absolute_uri(filefield.url) if request else filefield.url
    return fallback_url or None


class AmenitySerializer(serializers.ModelSerializer):
    class Meta:
        model = Amenity
        fields = ["id", "name", "code", "icon", "is_filterable"]


class PropertyCategorySerializer(serializers.ModelSerializer):
    property_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = PropertyCategory
        fields = ["id", "name", "slug", "property_type", "description", "icon", "image_url", "sort_order", "property_count"]
        extra_kwargs = {"slug": {"required": False}}


class PropertyImageSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = PropertyImage
        fields = ["id", "url", "image", "image_url", "caption", "is_cover", "sort_order"]
        extra_kwargs = {"image": {"write_only": True, "required": False}, "image_url": {"required": False}}

    def get_url(self, obj):
        return absolute_media(self.context.get("request"), obj.image, obj.image_url)

    def validate(self, attrs):
        if not attrs.get("image") and not attrs.get("image_url") and not self.instance:
            raise serializers.ValidationError("Upload an image file or provide an image URL.")
        return attrs


class RoomTypePublicSerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()
    amenities = AmenitySerializer(many=True, read_only=True)

    class Meta:
        model = RoomType
        fields = [
            "id", "name", "description", "max_guests", "bed_configuration", "size_sqm",
            "price_per_night", "breakfast_included", "image", "amenities",
        ]

    def get_image(self, obj):
        return absolute_media(self.context.get("request"), obj.image, obj.image_url)


class RoomTypeOwnerSerializer(serializers.ModelSerializer):
    image_display = serializers.SerializerMethodField()
    amenity_ids = serializers.PrimaryKeyRelatedField(
        source="amenities", many=True, queryset=Amenity.objects.all(), required=False
    )
    property_name = serializers.CharField(source="property.name", read_only=True)
    currency = serializers.CharField(source="property.currency", read_only=True)

    class Meta:
        model = RoomType
        fields = [
            "id", "property", "property_name", "currency", "name", "description", "max_guests",
            "bed_configuration", "size_sqm", "price_per_night", "total_units", "breakfast_included",
            "image", "image_url", "image_display", "amenity_ids", "is_active", "created_at",
        ]
        read_only_fields = ["id", "created_at"]
        extra_kwargs = {"image": {"write_only": True, "required": False}}

    def get_image_display(self, obj):
        return absolute_media(self.context.get("request"), obj.image, obj.image_url)

    def validate_property(self, prop):
        user = self.context["request"].user
        if not user.is_platform_admin and prop.owner_id != user.id:
            raise serializers.ValidationError("You can only add rooms to your own properties.")
        return prop


class RoomInventorySerializer(serializers.ModelSerializer):
    class Meta:
        model = RoomInventory
        fields = ["id", "room_type", "date", "units_available", "price_override", "note"]


class InventoryRangeSerializer(serializers.Serializer):
    room_type = serializers.PrimaryKeyRelatedField(queryset=RoomType.objects.all())
    start_date = serializers.DateField()
    end_date = serializers.DateField(help_text="Inclusive")
    units_available = serializers.IntegerField(min_value=0)
    price_override = serializers.DecimalField(max_digits=10, decimal_places=2, required=False, allow_null=True, min_value=1)
    note = serializers.CharField(required=False, allow_blank=True, max_length=200)
    clear = serializers.BooleanField(required=False, default=False, help_text="Remove overrides in the range instead.")

    def validate(self, attrs):
        if attrs["end_date"] < attrs["start_date"]:
            raise serializers.ValidationError({"end_date": "End date must be on or after the start date."})
        if (attrs["end_date"] - attrs["start_date"]).days > 366:
            raise serializers.ValidationError({"end_date": "Update at most one year at a time."})
        rt = attrs["room_type"]
        user = self.context["request"].user
        if not user.is_platform_admin and rt.property.owner_id != user.id:
            raise serializers.ValidationError({"room_type": "Not your room type."})
        if attrs["units_available"] > rt.total_units:
            raise serializers.ValidationError({"units_available": f"This room type has only {rt.total_units} units."})
        return attrs


class DestinationMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = Destination
        fields = ["id", "name", "slug"]


class PropertyListSerializer(serializers.ModelSerializer):
    destination = DestinationMiniSerializer(read_only=True)
    category = serializers.CharField(source="category.name", default=None, read_only=True)
    cover_image = serializers.SerializerMethodField()
    min_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True, default=None)
    avg_rating = serializers.SerializerMethodField()
    review_count = serializers.IntegerField(read_only=True, default=0)
    instant_booking = serializers.BooleanField(source="instant_booking_enabled", read_only=True)
    amenity_codes = serializers.SerializerMethodField()

    class Meta:
        model = Property
        fields = [
            "id", "name", "slug", "property_type", "category", "destination", "short_description",
            "cover_image", "min_price", "currency", "avg_rating", "review_count", "star_rating",
            "is_featured", "is_sample_data", "instant_booking", "amenity_codes", "latitude", "longitude",
            "status", "created_at",
        ]

    def get_cover_image(self, obj):
        imgs = list(obj.images.all())  # prefetched
        if not imgs:
            return None
        cover = next((i for i in imgs if i.is_cover), imgs[0])
        return absolute_media(self.context.get("request"), cover.image, cover.image_url)

    def get_avg_rating(self, obj):
        v = getattr(obj, "avg_rating", None)
        return round(float(v), 1) if v is not None else None

    def get_amenity_codes(self, obj):
        return [a.code for a in obj.amenities.all()]


class PropertyDetailSerializer(PropertyListSerializer):
    images = PropertyImageSerializer(many=True, read_only=True)
    room_types = serializers.SerializerMethodField()
    amenities = AmenitySerializer(many=True, read_only=True)
    category_detail = PropertyCategorySerializer(source="category", read_only=True)
    owner_name = serializers.SerializerMethodField()
    booking_mode = serializers.CharField(read_only=True)

    class Meta(PropertyListSerializer.Meta):
        fields = PropertyListSerializer.Meta.fields + [
            "description", "address", "images", "room_types", "amenities", "category_detail",
            "tax_rate", "service_fee_rate", "check_in_time", "check_out_time", "cancellation_policy",
            "house_rules", "contact_email", "contact_phone", "website", "booking_mode", "owner_name",
            "live_inventory_verified", "rejection_reason", "updated_at",
        ]

    def get_room_types(self, obj):
        rooms = [r for r in obj.room_types.all() if r.is_active]
        return RoomTypePublicSerializer(rooms, many=True, context=self.context).data

    def get_owner_name(self, obj):
        prof = getattr(obj.owner, "owner_profile", None)
        return prof.business_name if prof else None


class PropertyWriteSerializer(serializers.ModelSerializer):
    """Used by owners (and admins) to create / edit listings. Moderation fields are read-only here."""

    destination = serializers.SlugRelatedField(slug_field="slug", queryset=Destination.objects.all())
    category = serializers.PrimaryKeyRelatedField(queryset=PropertyCategory.objects.all(), required=False, allow_null=True)
    amenity_ids = serializers.PrimaryKeyRelatedField(source="amenities", many=True, queryset=Amenity.objects.all(), required=False)

    class Meta:
        model = Property
        fields = [
            "id", "name", "slug", "property_type", "category", "destination", "short_description", "description",
            "address", "latitude", "longitude", "star_rating", "amenity_ids", "currency", "tax_rate",
            "service_fee_rate", "check_in_time", "check_out_time", "cancellation_policy", "house_rules",
            "contact_email", "contact_phone", "website", "booking_mode",
            "status", "rejection_reason", "live_inventory_verified", "is_featured",
        ]
        read_only_fields = ["id", "slug", "status", "rejection_reason", "live_inventory_verified", "is_featured"]

    def validate_description(self, v):
        if len(v.strip()) < 50:
            raise serializers.ValidationError("Please write at least 50 characters.")
        return v


class WishlistSerializer(serializers.ModelSerializer):
    property = PropertyListSerializer(read_only=True)
    property_id = serializers.PrimaryKeyRelatedField(
        source="property", queryset=Property.objects.filter(status=Property.Status.APPROVED), write_only=True
    )

    class Meta:
        model = Wishlist
        fields = ["id", "property", "property_id", "created_at"]
