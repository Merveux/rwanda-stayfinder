import re

from django.core.cache import cache
from django.core import mail
from rest_framework.test import APITestCase

from .models import User


class AuthTests(APITestCase):
    def setUp(self):
        cache.clear()  # reset throttle counters between tests

    def register(self, **over):
        data = {"full_name": "Ana Silva", "email": "ana@example.com", "password": "Kigali-Trip-2027",
                "confirm_password": "Kigali-Trip-2027", "country": "Portugal", "phone": "+351912345678"}
        data.update(over)
        return self.client.post("/api/auth/register/", data, format="json")

    def test_register_login_me_logout(self):
        res = self.register()
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["user"]["role"], "customer")
        self.assertTrue(User.objects.get(email="ana@example.com").password.startswith("pbkdf2_"))

        res = self.client.post("/api/auth/login/", {"email": "ANA@example.com", "password": "Kigali-Trip-2027"}, format="json")
        self.assertEqual(res.status_code, 200)
        access, refresh = res.data["access"], res.data["refresh"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        self.assertEqual(self.client.get("/api/auth/me/").data["email"], "ana@example.com")
        self.assertEqual(self.client.post("/api/auth/logout/", {"refresh": refresh}, format="json").status_code, 200)
        self.assertEqual(self.client.post("/api/auth/refresh/", {"refresh": refresh}, format="json").status_code, 401)

    def test_password_mismatch_and_phone_format(self):
        self.assertEqual(self.register(confirm_password="nope").status_code, 400)
        self.assertEqual(self.register(phone="0788123456").status_code, 400)

    def test_duplicate_email(self):
        self.register()
        self.assertEqual(self.register().status_code, 400)

    def test_owner_registration(self):
        res = self.client.post("/api/auth/register/owner/", {
            "full_name": "Jean Owner", "email": "jean@example.com", "password": "Lodge-Owner-2027",
            "confirm_password": "Lodge-Owner-2027", "country": "Rwanda", "phone": "+250788123456",
            "business_name": "Jean Lodges",
        }, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["user"]["role"], "owner")

    def test_password_reset_flow(self):
        self.register()
        self.client.post("/api/auth/forgot-password/", {"email": "ana@example.com"}, format="json")
        self.assertEqual(len(mail.outbox), 1)
        uid, token = re.search(r"/reset-password/([^/]+)/(\S+)", mail.outbox[0].body).groups()
        res = self.client.post("/api/auth/reset-password/", {
            "uid": uid, "token": token, "new_password": "New-Secure-Pass-9", "confirm_password": "New-Secure-Pass-9",
        }, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        res = self.client.post("/api/auth/login/", {"email": "ana@example.com", "password": "New-Secure-Pass-9"}, format="json")
        self.assertEqual(res.status_code, 200)
