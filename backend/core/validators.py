from django.conf import settings
from django.core.exceptions import ValidationError
from PIL import Image

ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}


def validate_image_file(f):
    """Reject oversized files and anything that is not a real JPEG/PNG/WEBP image."""
    max_bytes = settings.MAX_UPLOAD_IMAGE_MB * 1024 * 1024
    if f.size > max_bytes:
        raise ValidationError(f"Image must be smaller than {settings.MAX_UPLOAD_IMAGE_MB} MB.")
    try:
        pos = f.tell() if hasattr(f, "tell") else 0
        img = Image.open(f)
        img.verify()  # detects truncated / disguised files
        fmt = img.format
        f.seek(pos)
    except Exception:
        raise ValidationError("Upload a valid image file (JPEG, PNG or WEBP).")
    if fmt not in ALLOWED_IMAGE_FORMATS:
        raise ValidationError("Only JPEG, PNG and WEBP images are allowed.")
