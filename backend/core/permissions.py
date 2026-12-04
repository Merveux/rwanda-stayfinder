from rest_framework.permissions import SAFE_METHODS, BasePermission


class IsPlatformAdmin(BasePermission):
    message = "Administrator access is required."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_platform_admin)


class IsOwnerRole(BasePermission):
    message = "A property-owner account is required."

    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and (u.is_owner or u.is_platform_admin))


class IsCustomerRole(BasePermission):
    message = "A customer account is required."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == "customer")


class IsPropertyOwnerOrAdmin(BasePermission):
    """Object-level: property (or object with .property) must belong to the user, unless admin."""

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS and getattr(view, "public_read", False):
            return True
        u = request.user
        if not u or not u.is_authenticated:
            return False
        if u.is_platform_admin:
            return True
        prop = obj if hasattr(obj, "owner_id") else getattr(obj, "property", None)
        return prop is not None and prop.owner_id == u.id
