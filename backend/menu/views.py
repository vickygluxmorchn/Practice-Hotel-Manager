from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import MenuItem


@api_view(["GET"])
@permission_classes([AllowAny])
def menu_list(request):
    """Active menu items. Public: contains no private data."""
    items = MenuItem.objects.filter(is_active=True, category__is_active=True).select_related("category")
    return Response([
        {
            "id": item.id,
            "name": item.name,
            "category": item.category.name,
            "description": item.description,
            "emoji": item.emoji,
            "basePrice": float(item.base_price),
            "isAvailable": item.is_available,
            "isVeg": item.is_veg,
        }
        for item in items
    ])
