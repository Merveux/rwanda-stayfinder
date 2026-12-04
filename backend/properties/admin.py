from django.contrib import admin
from django.utils import timezone

from .models import Amenity, Property, PropertyCategory, PropertyImage, RoomInventory, RoomType, Wishlist


class PropertyImageInline(admin.TabularInline):
    model = PropertyImage
    extra = 0


class RoomTypeInline(admin.StackedInline):
    model = RoomType
    extra = 0
    filter_horizontal = ["amenities"]


@admin.action(description="Approve selected properties")
def approve(modeladmin, request, queryset):
    queryset.update(status=Property.Status.APPROVED, approved_at=timezone.now(), rejection_reason="")


@admin.action(description="Suspend selected properties")
def suspend(modeladmin, request, queryset):
    queryset.update(status=Property.Status.SUSPENDED)


@admin.register(Property)
class PropertyAdmin(admin.ModelAdmin):
    list_display = ["name", "property_type", "destination", "owner", "status", "booking_mode",
                    "live_inventory_verified", "is_featured", "is_sample_data"]
    list_filter = ["status", "property_type", "destination", "booking_mode", "is_featured", "is_sample_data"]
    search_fields = ["name", "owner__email", "address"]
    prepopulated_fields = {"slug": ("name",)}
    filter_horizontal = ["amenities"]
    inlines = [PropertyImageInline, RoomTypeInline]
    actions = [approve, suspend]


@admin.register(RoomType)
class RoomTypeAdmin(admin.ModelAdmin):
    list_display = ["name", "property", "price_per_night", "max_guests", "total_units", "is_active"]
    list_filter = ["is_active"]
    search_fields = ["name", "property__name"]


@admin.register(RoomInventory)
class RoomInventoryAdmin(admin.ModelAdmin):
    list_display = ["room_type", "date", "units_available", "price_override"]
    list_filter = ["date"]
    search_fields = ["room_type__name", "room_type__property__name"]


admin.site.register(PropertyCategory)
admin.site.register(Amenity)
admin.site.register(Wishlist)
