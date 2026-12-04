from django.contrib import admin

from .models import Destination


@admin.register(Destination)
class DestinationAdmin(admin.ModelAdmin):
    list_display = ["name", "province", "is_featured", "sort_order"]
    list_editable = ["is_featured", "sort_order"]
    prepopulated_fields = {"slug": ("name",)}
    search_fields = ["name", "province"]
