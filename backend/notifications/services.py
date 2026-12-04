"""
In-app notifications plus optional email.

Email uses Django's configured EMAIL_BACKEND. In development that is the console backend, so
emails are printed to the server terminal and NOT delivered. Configure SMTP in .env for real email.
"""
import logging

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.mail import send_mail
from django.db.models import Q

from .models import Notification

logger = logging.getLogger("stayfinder")


def notify(user, title, message, link="", email=False):
    if user is None:
        return None
    n = Notification.objects.create(user=user, title=title, message=message, link=link)
    if email and user.email:
        try:
            send_mail(
                subject=f"Rwanda Stayfinder — {title}",
                message=f"Hello {user.full_name},\n\n{message}\n\n{settings.FRONTEND_URL}{link}",
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=False,
            )
        except Exception:  # never break a booking because email failed
            logger.exception("Could not send notification email to %s", user.email)
    return n


def notify_admins(title, message, link=""):
    User = get_user_model()
    admins = User.objects.filter(Q(role="admin") | Q(is_staff=True), is_active=True)
    Notification.objects.bulk_create([Notification(user=u, title=title, message=message, link=link) for u in admins])
    if settings.ADMIN_NOTIFICATION_EMAIL:
        send_mail(f"[Stayfinder admin] {title}", message, settings.DEFAULT_FROM_EMAIL,
                  [settings.ADMIN_NOTIFICATION_EMAIL], fail_silently=True)
