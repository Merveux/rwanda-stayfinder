"""
python manage.py seed_demo            # create demo data (safe to re-run)
python manage.py seed_demo --reset    # delete demo listings/bookings first

All properties created here are DEMO records (is_sample_data=True). Names refer to real Rwandan
properties for realism only; this does NOT imply any partnership. Prices, rooms and availability
are illustrative and must not be presented as current commercial information.
Images are generic stock photos from Unsplash: replace them with the property's own photos.
No reviews are created, because reviews must come from real completed stays.
"""
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from accounts.models import CustomerProfile, PropertyOwnerProfile
from bookings.models import Booking, BookingRoom
from core.models import SiteContent
from destinations.models import Destination
from properties.models import Amenity, Property, PropertyCategory, PropertyImage, RoomType

User = get_user_model()


def u(photo_id, w=1600):
    return f"https://images.unsplash.com/{photo_id}?auto=format&fit=crop&w={w}&q=80"


IMG = {
    "hotel_ext": u("photo-1566073771259-6a8506099945"),
    "hotel_pool": u("photo-1571896349842-33c89424de2d"),
    "resort_pool": u("photo-1520250497591-112f2f40a3f4"),
    "resort": u("photo-1551882547-ff40c63fe5fa"),
    "lobby": u("photo-1542314831-068cd1dbfeeb"),
    "room1": u("photo-1582719478250-c89cae4dc85b"),
    "room2": u("photo-1611892440504-42a792e24d32"),
    "room3": u("photo-1590490360182-c33d57733427"),
    "room4": u("photo-1578683010236-d716f9a3f461"),
    "room5": u("photo-1445019980597-93fa8acb246c"),
    "bedroom": u("photo-1505691938895-1758d7feb511"),
    "apartment": u("photo-1502672260266-1c1ef2d93688"),
    "living": u("photo-1493809842364-78817add7ffb"),
    "villa": u("photo-1584132967334-10e028bd69f7"),
    "lake": u("photo-1501785888041-af3ef285b470"),
    "mountains": u("photo-1464822759023-fed622ff2c3b"),
    "forest": u("photo-1448375240586-882707db888b"),
    "savanna": u("photo-1516426122078-c23e76319801"),
    "city": u("photo-1480714378408-67cf0d13bc1b"),
    "tea": u("photo-1563822249548-9a72b6353cd1"),
    "tent": u("photo-1504280390367-361c6d9f38f4"),
    "lodge": u("photo-1449158743715-0a90ebb6d2d8"),
}

DESTINATIONS = [
    ("Kigali", "Kigali City", "Rwanda's clean, green and vibrant capital",
     "The starting point of most journeys: museums, the Kigali Genocide Memorial, a lively food and art scene, and easy access to every region.",
     IMG["city"], -1.9441, 30.0619),
    ("Musanze", "Northern Province", "Gateway to Volcanoes National Park",
     "Base for mountain gorilla and golden monkey trekking, volcano hikes and the twin lakes Burera and Ruhondo.",
     IMG["mountains"], -1.4998, 29.6346),
    ("Rubavu", "Western Province", "Sandy shores on Lake Kivu",
     "A relaxed lakeside town with beaches, boat trips, hot springs and the Congo Nile Trail.",
     IMG["lake"], -1.6779, 29.2593),
    ("Karongi", "Western Province", "Islands, bays and quiet lake views",
     "A peaceful stretch of Lake Kivu known for island hopping, kayaking and coffee farms.",
     IMG["lake"], -2.0600, 29.3480),
    ("Nyungwe", "Southern & Western Provinces", "Ancient montane rainforest",
     "Chimpanzee tracking, the canopy walkway, waterfalls and hundreds of bird species surrounded by tea plantations.",
     IMG["forest"], -2.4846, 29.2016),
    ("Akagera", "Eastern Province", "Rwanda's Big Five savannah",
     "Game drives and boat safaris among lions, rhinos, elephants, buffalo and leopards.",
     IMG["savanna"], -1.8790, 30.7150),
    ("Rusizi", "Western Province", "Southern Lake Kivu and Nyungwe's doorstep",
     "A green lakeside region near the Nyungwe forest, ideal for combining forest and lake.",
     IMG["tea"], -2.4846, 28.9075),
    ("Huye", "Southern Province", "Culture, history and the university town",
     "Home to the Ethnographic Museum and the King's Palace at Nyanza nearby.",
     IMG["lodge"], -2.5967, 29.7394),
]

CATEGORIES = [
    ("Luxury Hotels", "hotel", "Five-star comfort and service", "Crown", IMG["lobby"]),
    ("Affordable Hotels", "hotel", "Great value, central locations", "BadgeDollarSign", IMG["room2"]),
    ("Safari Lodges", "lodge", "Wake up close to the wildlife", "Trees", IMG["tent"]),
    ("Boutique Hotels", "hotel", "Small, stylish and personal", "Gem", IMG["room1"]),
    ("Serviced Apartments", "apartment", "Space for longer stays", "Building2", IMG["apartment"]),
    ("Holiday Homes", "holiday_home", "Whole homes for families and groups", "Home", IMG["living"]),
    ("Lakeside Resorts", "resort", "Lake Kivu and Lake Muhazi escapes", "Waves", IMG["resort_pool"]),
    ("Guesthouses", "guesthouse", "Friendly, local and affordable", "DoorOpen", IMG["bedroom"]),
]

AMENITIES = [
    ("Swimming pool", "pool", "Waves"), ("Free Wi-Fi", "wifi", "Wifi"), ("Restaurant", "restaurant", "UtensilsCrossed"),
    ("Airport transfer", "airport-transfer", "Plane"), ("Parking", "parking", "ParkingCircle"),
    ("Breakfast included", "breakfast", "Coffee"), ("Air conditioning", "air-conditioning", "AirVent"),
    ("Gym", "gym", "Dumbbell"), ("Family-friendly", "family-friendly", "Baby"), ("Lake view", "lake-view", "Sailboat"),
    ("Mountain view", "mountain-view", "Mountain"), ("Pet-friendly", "pet-friendly", "PawPrint"),
    ("Spa", "spa", "Flower2"), ("Bar", "bar", "Wine"), ("24-hour reception", "reception-24h", "Clock"),
    ("Kitchen", "kitchen", "CookingPot"), ("Laundry", "laundry", "Shirt"),
]

STANDARD_CANCEL = (
    "Demo policy: free cancellation up to 14 days before arrival. Cancellations within 14 days may be "
    "charged the first night. Confirm the actual policy with the property before travelling."
)

PROPERTIES = [
    {
        "name": "Kigali Serena Hotel", "type": "hotel", "dest": "Kigali", "cat": "Luxury Hotels", "stars": 5,
        "short": "Landmark five-star hotel in central Kigali with tropical gardens and a large pool.",
        "desc": "A classic address in the heart of Kigali, close to the city centre, conference venues and embassies. "
                "Expect landscaped gardens, an outdoor pool, several restaurants and a spa — a comfortable base for "
                "business travellers and for the first and last nights of a Rwanda itinerary.",
        "lat": -1.9536, "lng": 30.0606, "address": "KN 3 Ave, Kigali",
        "amen": ["pool", "wifi", "restaurant", "airport-transfer", "parking", "breakfast", "air-conditioning", "gym", "spa", "bar", "reception-24h", "family-friendly"],
        "tax": "18", "fee": "0", "instant": True, "featured": True,
        "images": [IMG["hotel_pool"], IMG["lobby"], IMG["room1"], IMG["hotel_ext"]],
        "rooms": [("Deluxe Room", 2, "1 king or 2 twin beds", 32, "320", 20, True, IMG["room1"]),
                  ("Executive Room", 2, "1 king bed", 40, "420", 8, True, IMG["room2"]),
                  ("Family Suite", 4, "1 king + 2 single beds", 65, "640", 3, True, IMG["room5"])],
    },
    {
        "name": "Radisson Blu Hotel & Convention Centre", "type": "hotel", "dest": "Kigali", "cat": "Luxury Hotels", "stars": 5,
        "short": "Modern hotel connected to the Kigali Convention Centre, ideal for business and events.",
        "desc": "Contemporary rooms next to the domed Kigali Convention Centre in Kimihurura, with an outdoor pool, "
                "fitness centre and several dining options. Well placed for conferences, the airport and the city's "
                "restaurants.",
        "lat": -1.9536, "lng": 30.0930, "address": "KG 2 Roundabout, Kimihurura, Kigali",
        "amen": ["pool", "wifi", "restaurant", "airport-transfer", "parking", "air-conditioning", "gym", "spa", "bar", "reception-24h"],
        "tax": "18", "fee": "0", "instant": True, "featured": True,
        "images": [IMG["hotel_ext"], IMG["resort_pool"], IMG["room2"], IMG["lobby"]],
        "rooms": [("Superior Room", 2, "1 king or 2 twin beds", 30, "280", 25, False, IMG["room2"]),
                  ("Business Class Room", 2, "1 king bed", 34, "350", 10, True, IMG["room3"]),
                  ("Junior Suite", 3, "1 king bed + sofa bed", 55, "520", 4, True, IMG["room4"])],
    },
    {
        "name": "Lake Kivu Serena Hotel", "type": "resort", "dest": "Rubavu", "cat": "Lakeside Resorts", "stars": 4,
        "short": "Beachfront resort on the shores of Lake Kivu with gardens and water activities.",
        "desc": "Set on a sandy beach in Rubavu, this lakeside resort combines palm-lined gardens, a pool and direct "
                "lake access. Spend the day on boat trips, kayaking or simply relaxing after gorilla trekking in the north.",
        "lat": -1.7032, "lng": 29.2574, "address": "Avenue de la Coopération, Rubavu",
        "amen": ["pool", "wifi", "restaurant", "parking", "breakfast", "lake-view", "family-friendly", "bar", "spa"],
        "tax": "18", "fee": "0", "instant": False, "featured": True,
        "images": [IMG["resort_pool"], IMG["lake"], IMG["room3"], IMG["resort"]],
        "rooms": [("Standard Garden Room", 2, "1 queen bed", 28, "210", 30, True, IMG["room3"]),
                  ("Lake View Room", 2, "1 king bed", 32, "260", 12, True, IMG["room1"]),
                  ("Family Room", 4, "2 double beds", 45, "340", 6, True, IMG["room5"])],
    },
    {
        "name": "Ruzizi Tented Lodge", "type": "lodge", "dest": "Akagera", "cat": "Safari Lodges", "stars": None,
        "short": "Intimate tented lodge on a lake inside Akagera National Park.",
        "desc": "A small eco-lodge of safari tents on wooden decks overlooking Lake Ihema. Fall asleep to hippos and "
                "wake up for early game drives and boat safaris in Rwanda's only Big Five park.",
        "lat": -1.9200, "lng": 30.7300, "address": "Akagera National Park",
        "amen": ["restaurant", "breakfast", "lake-view", "parking", "bar"],
        "tax": "18", "fee": "0", "instant": False, "featured": True,
        "images": [IMG["tent"], IMG["savanna"], IMG["lodge"]],
        "rooms": [("Lakeside Tent", 2, "1 double or 2 twin beds", 30, "390", 9, True, IMG["tent"])],
    },
    {
        "name": "One&Only Nyungwe House", "type": "lodge", "dest": "Nyungwe", "cat": "Luxury Hotels", "stars": 5,
        "short": "Luxury forest retreat on a tea estate at the edge of Nyungwe National Park.",
        "desc": "Elegant rooms raised among the trees of a working tea plantation bordering Nyungwe forest. A base "
                "for chimpanzee tracking, the canopy walkway and forest hikes, with a spa and heated pool for afterwards.",
        "lat": -2.4600, "lng": 29.1300, "address": "Gisakura Tea Estate, Nyamasheke",
        "amen": ["pool", "wifi", "restaurant", "spa", "breakfast", "mountain-view", "airport-transfer", "bar"],
        "tax": "18", "fee": "0", "instant": False, "featured": True,
        "images": [IMG["forest"], IMG["tea"], IMG["villa"], IMG["room4"]],
        "rooms": [("Forest View Room", 2, "1 king bed", 60, "1450", 16, True, IMG["room4"]),
                  ("Two-Bedroom Family Suite", 4, "1 king + 2 twin beds", 120, "2600", 3, True, IMG["villa"])],
    },
    {
        "name": "Wilderness Bisate", "type": "lodge", "dest": "Musanze", "cat": "Safari Lodges", "stars": None,
        "short": "Award-winning eco-lodge in an amphitheatre of an extinct volcano near Volcanoes National Park.",
        "desc": "Six forest villas set on a hillside facing the Virunga volcanoes, with a strong reforestation "
                "programme. Ideal for gorilla trekking guests who want space, views and personal service.",
        "lat": -1.4600, "lng": 29.5300, "address": "Bisate, Musanze",
        "amen": ["restaurant", "wifi", "breakfast", "mountain-view", "airport-transfer", "bar"],
        "tax": "18", "fee": "0", "instant": False, "featured": True,
        "images": [IMG["mountains"], IMG["lodge"], IMG["room5"]],
        "rooms": [("Forest Villa", 2, "1 king or 2 twin beds", 85, "2200", 6, True, IMG["room5"])],
    },
    {
        "name": "Mantis Kivu Marina Bay", "type": "hotel", "dest": "Rusizi", "cat": "Boutique Hotels", "stars": 4,
        "short": "Lakeside hotel and marina in Rusizi, close to Nyungwe forest.",
        "desc": "A modern hotel on the southern shore of Lake Kivu with a marina, pool and lake-view restaurant. "
                "A convenient stop between Nyungwe forest and the lake.",
        "lat": -2.4800, "lng": 28.9000, "address": "Kamembe, Rusizi",
        "amen": ["pool", "wifi", "restaurant", "parking", "breakfast", "lake-view", "bar", "air-conditioning"],
        "tax": "18", "fee": "0", "instant": False, "featured": False,
        "images": [IMG["lake"], IMG["hotel_pool"], IMG["room2"]],
        "rooms": [("Standard Room", 2, "1 queen bed", 26, "160", 20, True, IMG["room2"]),
                  ("Lake View Suite", 3, "1 king bed + sofa", 48, "260", 4, True, IMG["room3"])],
    },
    {
        "name": "UMVA Muhazi", "type": "resort", "dest": "Kigali", "cat": "Lakeside Resorts", "stars": None,
        "short": "Calm lakeside retreat on Lake Muhazi, about an hour from Kigali.",
        "desc": "Cottages on the quiet shores of Lake Muhazi, popular for weekend escapes from the capital, "
                "with lake swimming, kayaks and a relaxed restaurant.",
        "lat": -1.8500, "lng": 30.3000, "address": "Lake Muhazi, Rwamagana",
        "amen": ["wifi", "restaurant", "parking", "breakfast", "lake-view", "family-friendly", "pet-friendly"],
        "tax": "18", "fee": "0", "instant": False, "featured": False,
        "images": [IMG["villa"], IMG["lake"], IMG["bedroom"]],
        "rooms": [("Lake Cottage", 2, "1 queen bed", 30, "140", 8, True, IMG["bedroom"]),
                  ("Family Cottage", 5, "1 queen + 3 single beds", 55, "230", 3, True, IMG["living"])],
    },
    {
        "name": "Kigali Heights Serviced Apartments (Demo)", "type": "apartment", "dest": "Kigali", "cat": "Serviced Apartments", "stars": None,
        "short": "Fictional demo apartment listing for testing longer stays with kitchens.",
        "desc": "This is a fictional demo listing used to show how serviced apartments look on Rwanda Stayfinder: "
                "fully equipped kitchens, weekly housekeeping, fast Wi-Fi and a workspace for digital nomads.",
        "lat": -1.9520, "lng": 30.0920, "address": "Kimihurura, Kigali",
        "amen": ["wifi", "kitchen", "laundry", "parking", "air-conditioning", "family-friendly", "pet-friendly"],
        "tax": "18", "fee": "5", "instant": False, "featured": False,
        "images": [IMG["apartment"], IMG["living"], IMG["bedroom"]],
        "rooms": [("Studio Apartment", 2, "1 queen bed", 35, "85", 6, False, IMG["apartment"]),
                  ("Two-Bedroom Apartment", 4, "2 queen beds", 80, "150", 4, False, IMG["living"])],
    },
    {
        "name": "Huye Hills Guesthouse (Demo)", "type": "guesthouse", "dest": "Huye", "cat": "Guesthouses", "stars": None,
        "short": "Fictional demo guesthouse near the Ethnographic Museum. Awaiting approval.",
        "desc": "A fictional demo guesthouse included so administrators can try the approval workflow. It is "
                "seeded with status 'pending' and is not publicly visible until approved.",
        "lat": -2.5967, "lng": 29.7394, "address": "Huye town",
        "amen": ["wifi", "breakfast", "parking"],
        "tax": "0", "fee": "0", "instant": False, "featured": False, "status": "pending",
        "images": [IMG["bedroom"]],
        "rooms": [("Double Room", 2, "1 double bed", 18, "45", 6, True, IMG["bedroom"])],
    },
]

FAQ = [
    {"q": "Is my booking confirmed when I submit it?",
     "a": "Only if the property offers instant booking — this is shown on the property page. Otherwise your booking is a request: the property or our team checks availability and price, and you will be notified when it is confirmed or declined."},
    {"q": "Do I pay online?",
     "a": "Not yet. In the current version no payment is taken on the website. The property will explain how and when to pay after confirming your booking."},
    {"q": "Which currency are prices shown in?",
     "a": "Each property sets its own currency (usually USD). You can switch the display to Rwandan francs (RWF); RWF amounts use an indicative exchange rate and the property's currency is what applies."},
    {"q": "How do I cancel?",
     "a": "Open My Bookings in your dashboard. Pending requests are cancelled straight away. For confirmed bookings, you send a cancellation request that the property processes under its cancellation policy."},
    {"q": "Do I need a visa to visit Rwanda?",
     "a": "Many nationalities can get a visa on arrival or an e-visa. Rules change, so please check the official Rwanda Directorate General of Immigration and Emigration website before you travel."},
    {"q": "Are the reviews real?",
     "a": "Yes. Only guests whose stay was completed through Rwanda Stayfinder can leave a review, so every review is linked to a real booking."},
    {"q": "I own a hotel, lodge or apartment. How do I list it?",
     "a": "Click 'List Your Property', create an owner account, add your property, photos and rooms, and submit it. Our team reviews every listing before it goes live."},
]


class Command(BaseCommand):
    help = "Seed development/demo data for Rwanda Stayfinder."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Remove existing demo listings and their bookings first.")

    @transaction.atomic
    def handle(self, *args, **opts):
        if opts["reset"]:
            demo = Property.objects.filter(is_sample_data=True)
            BookingRoom.objects.filter(booking__property__in=demo).delete()
            Booking.objects.filter(property__in=demo).delete()
            demo.delete()
            self.stdout.write("Removed existing demo listings.")

        admin = self._user("admin@stayfinder.dev", "Admin@12345", "Platform Admin", "admin", superuser=True)
        owner = self._user("owner@stayfinder.dev", "Owner@12345", "Demo Property Owner", "owner")
        guest = self._user("guest@stayfinder.dev", "Guest@12345", "Emma Traveller", "customer")
        PropertyOwnerProfile.objects.get_or_create(
            user=owner, defaults={"business_name": "Demo Hospitality Ltd", "business_phone": "+250788000000",
                                  "business_email": owner.email, "is_verified": True},
        )
        CustomerProfile.objects.get_or_create(user=guest, defaults={"country_of_residence": "United Kingdom", "phone": "+447700900123"})
        CustomerProfile.objects.get_or_create(user=admin)

        for i, (name, prov, tag, desc, img, lat, lng) in enumerate(DESTINATIONS):
            Destination.objects.update_or_create(name=name, defaults={
                "province": prov, "tagline": tag, "description": desc, "image_url": img,
                "latitude": lat, "longitude": lng, "sort_order": i, "is_featured": True,
            })
        for i, (name, ptype, desc, icon, img) in enumerate(CATEGORIES):
            PropertyCategory.objects.update_or_create(name=name, defaults={
                "property_type": ptype, "description": desc, "icon": icon, "image_url": img, "sort_order": i,
            })
        for name, code, icon in AMENITIES:
            Amenity.objects.update_or_create(code=code, defaults={"name": name, "icon": icon})

        created = 0
        for p in PROPERTIES:
            if Property.objects.filter(name=p["name"]).exists():
                continue
            prop = Property.objects.create(
                owner=owner, name=p["name"], property_type=p["type"],
                destination=Destination.objects.get(name=p["dest"]),
                category=PropertyCategory.objects.get(name=p["cat"]),
                short_description=p["short"], description=p["desc"], address=p["address"],
                latitude=p["lat"], longitude=p["lng"], star_rating=p["stars"], currency="USD",
                tax_rate=Decimal(p["tax"]), service_fee_rate=Decimal(p["fee"]),
                cancellation_policy=STANDARD_CANCEL,
                house_rules="Demo listing. Check-in from 14:00, check-out by 11:00. No smoking indoors.",
                contact_email="reservations@example.com", contact_phone="+250780000000",
                booking_mode="instant" if p["instant"] else "request",
                live_inventory_verified=p["instant"],
                status=p.get("status", "approved"),
                approved_at=timezone.now() if p.get("status", "approved") == "approved" else None,
                submitted_at=timezone.now(),
                is_featured=p["featured"], is_sample_data=True,
            )
            prop.amenities.set(Amenity.objects.filter(code__in=p["amen"]))
            for i, url in enumerate(p["images"]):
                PropertyImage.objects.create(property=prop, image_url=url, is_cover=(i == 0), sort_order=i,
                                             caption=f"{prop.name} (stock photo for demo)")
            for (rname, guests, beds, size, price, units, bfast, img) in p["rooms"]:
                rt = RoomType.objects.create(
                    property=prop, name=rname, max_guests=guests, bed_configuration=beds, size_sqm=size,
                    price_per_night=Decimal(price), total_units=units, breakfast_included=bfast, image_url=img,
                    description=f"Demo room type. {beds}, about {size} m².",
                )
                rt.amenities.set(Amenity.objects.filter(code__in=["wifi", "air-conditioning"]) )
            created += 1

        SiteContent.objects.update_or_create(key="faq", defaults={"title": "Frequently Asked Questions", "data": {"items": FAQ}})

        self._demo_bookings(guest)
        self.stdout.write(self.style.SUCCESS(f"Seed complete. {created} new demo properties."))
        self.stdout.write("Development logins (change or delete before going live):")
        self.stdout.write("  admin@stayfinder.dev / Admin@12345")
        self.stdout.write("  owner@stayfinder.dev / Owner@12345")
        self.stdout.write("  guest@stayfinder.dev / Guest@12345")

    def _user(self, email, password, name, role, superuser=False):
        user = User.objects.filter(email=email).first()
        if user:
            return user
        if superuser:
            return User.objects.create_superuser(email=email, password=password, full_name=name)
        return User.objects.create_user(email=email, password=password, full_name=name, role=role,
                                        country="Rwanda" if role == "owner" else "United Kingdom")

    def _demo_bookings(self, guest):
        if Booking.objects.filter(customer=guest).exists():
            return
        today = timezone.localdate()
        samples = [
            ("Lake Kivu Serena Hotel", today - timedelta(days=40), 3, "completed"),
            ("Ruzizi Tented Lodge", today + timedelta(days=45), 2, "pending"),
        ]
        for name, ci, nights, status in samples:
            prop = Property.objects.filter(name=name).first()
            if not prop:
                continue
            rt = prop.room_types.first()
            sub = rt.price_per_night * nights
            tax = (sub * prop.tax_rate / 100).quantize(Decimal("0.01"))
            b = Booking.objects.create(
                customer=guest, property=prop, check_in=ci, check_out=ci + timedelta(days=nights), guests=2,
                rooms_count=1, nights=nights, guest_full_name=guest.full_name, guest_email=guest.email,
                guest_phone="+447700900123", guest_country="United Kingdom", booking_mode=prop.booking_mode,
                status=status, currency=prop.currency, subtotal=sub, tax_amount=tax, total_amount=sub + tax,
            )
            BookingRoom.objects.create(booking=b, room_type=rt, quantity=1, average_nightly_rate=rt.price_per_night, line_total=sub)
