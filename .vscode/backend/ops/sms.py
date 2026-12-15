"""Sends one-time codes to a mobile number.

SMS_BACKEND=console  prints the message in the server window (development)
SMS_BACKEND=locmem   keeps messages in SENT_MESSAGES (used by the tests)
SMS_BACKEND=disabled no gateway: codes cannot be sent and the request fails clearly
"""

from django.conf import settings
from rest_framework.exceptions import APIException

SENT_MESSAGES = []


class SmsUnavailable(APIException):
    status_code = 503
    default_detail = "SMS is not set up on this server, so the code could not be sent."
    default_code = "sms_unavailable"


def send_sms(number, text):
    backend = settings.SMS_BACKEND
    if backend == "console":
        print(f"\n[SMS to {number}] {text}\n", flush=True)
    elif backend == "locmem":
        SENT_MESSAGES.append((number, text))
    else:
        raise SmsUnavailable()
