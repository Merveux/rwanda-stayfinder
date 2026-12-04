import uuid
from datetime import time
from decimal import Decimal

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils.text import slugify

from core.validators import validate_image_file


class PropertyType(models.TextChoices):
    HOTEL = "hotel", "Hotel"
    LODGE = "lodge", "Lodge"
    APARTMENT = "apartment", "Apartment"
    RESORT = "resort", "Resort"
    GUESTHOUSE = "guesthouse", "Guesthouse"
    HOLIDAY_HOME = "holiday_home", "Holiday home"


class PropertyCategory(models.Model):
    """Marketing category, e.g. Luxury Hotels, Safari Lodges, Serviced Apartments."""

    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=110, unique=True)
    property_type = models.CharField(max_length=20, choices=PropertyType.choices, blank=True)
    description = models.CharField(max_length=255, blank=True)
    icon = models.CharField(max_length=50, blank=True, help_text="Lucide icon name used by the frontend.")
    image_url = models.URLField(blank=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "name"]
        verbose_name_plural = "property categories"

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Amenity(models.Model):
    """Facility used for filtering. `code` values are stable keys the frontend filters on."""

    name = models.CharField(max_length=80, unique=True)
    code = models.SlugField(max_length=50, unique=True)
    icon = models.CharField(max_length=50, blank=True)
    is_filterable = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "amenities"

    def __str__(self):
        return self.name


class Property(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PENDING = "pending", "Pending approval"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        SUSPENDED = "suspended", "Suspended"

    class BookingMode(models.TextChoices):
        INSTANT = "instant", "Instant booking"
        REQUEST = "request", "Booking request"

    class Currency(models.TextChoices):
        USD = "USD", "US Dollar"
        RWF = "RWF", "Rwandan Franc"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="properties")
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True)
    property_type = models.CharField(max_length=20, choices=PropertyType.choices, db_index=True)
    category = models.ForeignKey(PropertyCategory, on_delete=models.SET_NULL, null=True, blank=True, related_name="properties")
    destination = models.ForeignKey("destinations.Destination", on_delete=models.PROTECT, related_name="properties")

    short_description = models.CharField(max_length=300)
    description = models.TextField()
    address = models.CharField(max_length=255, blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    star_rating = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=[MinValueValidator(1), MaxValueValidator(5)],
        help_text="Official hotel classification, if any (not a guest rating).",
    )
    amenities = models.ManyToManyField(Amenity, blank=True, related_name="properties")

    currency = models.CharField(max_length=3, choices=Currency.choices, default=Currency.USD)
    tax_rate = models.DecimalField(
        max_digits=5, decimal_places=2, default=Decimal("0"),
        validators=[MinValueValidator(0), MaxValueValidator(50)], help_text="VAT / tourism tax in percent.",
    )
    service_fee_rate = models.DecimalField(
        max_digits=5, decimal_places=2, default=Decimal("0"),
        validators=[MinValueValidator(0), MaxValueValidator(30)], help_text="Service charge in percent.",
    )

    check_in_time = models.TimeField(default=time(14, 0))
    check_out_time = models.TimeField(default=time(11, 0))
    cancellation_policy = models.TextField(blank=True)
    house_rules = models.TextField(blank=True)
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=32, blank=True)
    website = models.URLField(blank=True)

    booking_mode = models.CharField(max_length=10, choices=BookingMode.choices, default=BookingMode.REQUEST)
    live_inventory_verified = models.BooleanField(
        default=False,
        help_text="Admin-verified that this property keeps its inventory up to date. Required for instant booking.",
    )
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.DRAFT, db_index=True)
    rejection_reason = models.TextField(blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    is_featured = models.BooleanField(default=False, db_index=True)
    is_sample_data = models.BooleanField(
        default=False, help_text="Demo listing. Prices and availability are illustrative only."
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_featured", "-created_at"]
        verbose_name_plural = "properties"
        indexes = [
            models.Index(fields=["status", "property_type"]),
            models.Index(fields=["status", "destination"]),
        ]

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.name)[:200] or "property"
            slug, i = base, 2
            while Property.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug, i = f"{base}-{i}", i + 1
            self.slug = slug
        super().save(*args, **kwargs)

    @property
    def instant_booking_enabled(self):
        return self.booking_mode == self.BookingMode.INSTANT and self.live_inventory_verified

    def __str__(self):
        return self.name


class PropertyImage(models.Model):
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to="properties/%Y/%m/", blank=True, validators=[validate_image_file])
    image_url = models.URLField(blank=True)
    caption = models.CharField(max_length=200, blank=True)
    is_cover = models.BooleanField(default=False)
    sort_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-is_cover", "sort_order", "created_at"]

    def __str__(self):
        return f"Image for {self.property}"


class RoomType(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name="room_types")
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    max_guests = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(20)])
    bed_configuration = models.CharField(max_length=120, blank=True)
    size_sqm = models.PositiveIntegerField(null=True, blank=True)
    price_per_night = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal("1"))])
    total_units = models.PositiveIntegerField(
        default=1, validators=[MinValueValidator(1)], help_text="How many rooms/units of this type exist."
    )
    breakfast_included = models.BooleanField(default=False)
    image = models.ImageField(upload_to="rooms/%Y/%m/", blank=True, validators=[validate_image_file])
    image_url = models.URLField(blank=True)
    amenities = models.ManyToManyField(Amenity, blank=True, related_name="room_types")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["price_per_night"]
        constraints = [
            models.UniqueConstraint(fields=["property", "name"], name="unique_room_name_per_property"),
        ]

    def __str__(self):
        return f"{self.property.name} — {self.name}"


class RoomInventory(models.Model):
    """
    Per-date override of a room type's availability and price.

    If no row exists for a date, the room type's `total_units` and `price_per_night` apply.
    Owners set `units_available=0` to close a date (e.g. maintenance or sold elsewhere).
    """

    room_type = models.ForeignKey(RoomType, on_delete=models.CASCADE, related_name="inventory")
    date = models.DateField()
    units_available = models.PositiveIntegerField()
    price_override = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    note = models.CharField(max_length=200, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["date"]
        constraints = [
            models.UniqueConstraint(fields=["room_type", "date"], name="unique_inventory_per_room_date"),
        ]
        indexes = [models.Index(fields=["room_type", "date"])]
        verbose_name_plural = "room inventory"

    def __str__(self):
        return f"{self.room_type} on {self.date}: {self.units_available}"


class Wishlist(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="wishlist")
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name="saved_by")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [models.UniqueConstraint(fields=["user", "property"], name="unique_wishlist_item")]

    def __str__(self):
        return f"{self.user} ♥ {self.property}"
