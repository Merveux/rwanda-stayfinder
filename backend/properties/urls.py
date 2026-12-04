from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("properties", views.PropertyViewSet, basename="property")
router.register("amenities", views.AmenityViewSet, basename="amenity")
router.register("categories", views.PropertyCategoryViewSet, basename="category")
router.register("wishlist", views.WishlistViewSet, basename="wishlist")
router.register("owner/properties", views.OwnerPropertyViewSet, basename="owner-property")
router.register("owner/rooms", views.OwnerRoomTypeViewSet, basename="owner-room")
router.register("owner/inventory", views.OwnerInventoryViewSet, basename="owner-inventory")

urlpatterns = router.urls
