from django.contrib.auth import password_validation
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import CustomerProfile, PropertyOwnerProfile, User


class CustomerProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomerProfile
        fields = ["country_of_residence", "phone", "preferred_currency", "newsletter_opt_in"]


class OwnerProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = PropertyOwnerProfile
        fields = ["business_name", "business_phone", "business_email", "address", "tin_number", "is_verified"]
        read_only_fields = ["is_verified"]


class UserSerializer(serializers.ModelSerializer):
    customer_profile = CustomerProfileSerializer(read_only=True)
    owner_profile = OwnerProfileSerializer(read_only=True)
    is_platform_admin = serializers.BooleanField(read_only=True)

    class Meta:
        model = User
        fields = [
            "id", "email", "full_name", "role", "phone", "country", "is_platform_admin",
            "customer_profile", "owner_profile", "date_joined",
        ]
        read_only_fields = ["id", "email", "role", "date_joined"]


class UpdateMeSerializer(serializers.ModelSerializer):
    customer_profile = CustomerProfileSerializer(required=False)
    owner_profile = OwnerProfileSerializer(required=False)

    class Meta:
        model = User
        fields = ["full_name", "phone", "country", "customer_profile", "owner_profile"]

    @transaction.atomic
    def update(self, instance, validated_data):
        cp = validated_data.pop("customer_profile", None)
        op = validated_data.pop("owner_profile", None)
        for k, v in validated_data.items():
            setattr(instance, k, v)
        instance.save()
        if cp is not None:
            profile, _ = CustomerProfile.objects.get_or_create(user=instance)
            for k, v in cp.items():
                setattr(profile, k, v)
            profile.save()
        if op is not None and instance.is_owner:
            profile, _ = PropertyOwnerProfile.objects.get_or_create(
                user=instance, defaults={"business_name": instance.full_name}
            )
            for k, v in op.items():
                setattr(profile, k, v)
            profile.save()
        return instance


class _BaseRegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, style={"input_type": "password"})
    confirm_password = serializers.CharField(write_only=True, style={"input_type": "password"})
    country = serializers.CharField(max_length=100)
    phone = serializers.RegexField(
        r"^\+[1-9]\d{6,14}$",
        max_length=16,
        error_messages={"invalid": "Enter the phone number in international format, e.g. +250788123456."},
    )

    def validate_email(self, value):
        value = value.lower().strip()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate(self, attrs):
        if attrs["password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        temp_user = User(email=attrs["email"], full_name=attrs["full_name"])
        password_validation.validate_password(attrs["password"], temp_user)
        return attrs


class RegisterCustomerSerializer(_BaseRegisterSerializer):
    @transaction.atomic
    def create(self, data):
        user = User.objects.create_user(
            email=data["email"], password=data["password"], full_name=data["full_name"],
            phone=data["phone"], country=data["country"], role=User.Role.CUSTOMER,
        )
        CustomerProfile.objects.create(user=user, country_of_residence=data["country"], phone=data["phone"])
        return user


class RegisterOwnerSerializer(_BaseRegisterSerializer):
    business_name = serializers.CharField(max_length=200)
    business_phone = serializers.CharField(max_length=32, required=False, allow_blank=True)
    address = serializers.CharField(max_length=255, required=False, allow_blank=True)

    @transaction.atomic
    def create(self, data):
        user = User.objects.create_user(
            email=data["email"], password=data["password"], full_name=data["full_name"],
            phone=data["phone"], country=data["country"], role=User.Role.OWNER,
        )
        PropertyOwnerProfile.objects.create(
            user=user, business_name=data["business_name"],
            business_phone=data.get("business_phone", ""), address=data.get("address", ""),
            business_email=data["email"],
        )
        return user


class EmailTokenObtainSerializer(TokenObtainPairSerializer):
    """Login with email + password; returns tokens plus the user payload."""

    def validate(self, attrs):
        attrs["email"] = attrs.get("email", "").lower().strip()
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["role"] = user.role
        token["name"] = user.full_name
        return token


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)
    confirm_password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        user = self.context["request"].user
        if not user.check_password(attrs["current_password"]):
            raise serializers.ValidationError({"current_password": "Current password is incorrect."})
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        password_validation.validate_password(attrs["new_password"], user)
        return attrs


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()


class ResetPasswordSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True)
    confirm_password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        return attrs
