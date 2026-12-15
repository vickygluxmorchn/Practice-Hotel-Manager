from rest_framework.permissions import BasePermission


class IsStaffMember(BasePermission):
    """Kitchen and manager logins only. Partner and rider accounts are not staff."""

    message = "Staff access only."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_staff and user.is_active)
