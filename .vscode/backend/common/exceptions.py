"""Every error response has a readable "message" (the manager UI shows it) plus the raw "errors"."""

from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import exceptions as drf
from rest_framework.views import exception_handler


def _first_message(data):
    if isinstance(data, str):
        return data
    if isinstance(data, list) and data:
        return _first_message(data[0])
    if isinstance(data, dict):
        for value in data.values():
            found = _first_message(value)
            if found:
                return found
    return ""


def handler(exc, context):
    if isinstance(exc, DjangoValidationError):
        exc = drf.ValidationError(exc.messages)

    response = exception_handler(exc, context)
    if response is None:
        return None

    data = response.data
    message = _first_message(data) or "Request failed."
    if isinstance(data, dict) and "detail" in data:
        message = str(data["detail"])

    errors = data if isinstance(data, dict) and "detail" not in data else None
    response.data = {"message": message, "detail": message}
    if errors is not None:
        response.data["errors"] = errors
    return response
