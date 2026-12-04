import logging

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import ProtectedError
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger("stayfinder")


class BookingUnavailable(Exception):
    """Raised by the booking service when requested rooms are not available."""


def api_exception_handler(exc, context):
    """Consistent JSON errors. Converts Django ValidationErrors raised in services to 400s."""
    if isinstance(exc, DjangoValidationError):
        detail = exc.message_dict if hasattr(exc, "message_dict") else {"detail": exc.messages}
        return Response(detail, status=status.HTTP_400_BAD_REQUEST)
    if isinstance(exc, ProtectedError):
        return Response({"detail": "This item is in use by other records and cannot be deleted."}, status=status.HTTP_400_BAD_REQUEST)
    if isinstance(exc, BookingUnavailable):
        return Response({"detail": str(exc)}, status=status.HTTP_409_CONFLICT)

    response = exception_handler(exc, context)
    if response is None:
        logger.exception("Unhandled API error", exc_info=exc)
        return Response(
            {"detail": "Something went wrong on our side. Please try again."},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )
    return response
