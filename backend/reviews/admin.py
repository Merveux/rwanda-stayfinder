from django.contrib import admin

from .models import Review


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ["property", "author", "rating", "is_verified", "is_published", "created_at"]
    list_filter = ["is_published", "is_verified", "rating"]
    list_editable = ["is_published"]
    search_fields = ["property__name", "author__email", "title"]
    raw_id_fields = ["booking"]
