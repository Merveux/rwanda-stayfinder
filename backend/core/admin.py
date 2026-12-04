from django.contrib import admin

from .models import ContactEnquiry, NewsletterSubscriber, SiteContent


@admin.register(ContactEnquiry)
class ContactEnquiryAdmin(admin.ModelAdmin):
    list_display = ["subject", "name", "email", "property", "status", "created_at"]
    list_filter = ["status"]
    search_fields = ["name", "email", "subject"]


@admin.register(SiteContent)
class SiteContentAdmin(admin.ModelAdmin):
    list_display = ["key", "title", "is_published", "updated_at"]


admin.site.register(NewsletterSubscriber)
