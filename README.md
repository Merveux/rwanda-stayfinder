# Rwanda Stayfinder

**Discover. Compare. Book.** A full-stack platform where international travellers find and book hotels, lodges, apartments and resorts in Rwanda before they arrive.

- **Frontend:** React 18, Vite, React Router, Axios, Tailwind CSS v4, React Hook Form, Lucide icons
- **Backend:** Django 5.1, Django REST Framework, Simple JWT, django-cors-headers, django-filter, drf-spectacular, Pillow
- **Database:** PostgreSQL

---

## 1. Project structure

```
rwanda-stayfinder/
├── backend/
│   ├── config/            settings (env-driven), urls, wsgi/asgi
│   ├── accounts/          custom User (email login, roles), Customer/Owner profiles, JWT auth, password reset
│   ├── destinations/      Destination model + API
│   ├── properties/        Property, PropertyCategory, Amenity, PropertyImage, RoomType, RoomInventory, Wishlist
│   │   └── search.py      search / filter / sort logic (PostgreSQL + availability)
│   ├── bookings/          Booking, BookingRoom
│   │   └── services.py    availability, pricing, concurrency-safe booking & status changes
│   ├── payments/          Payment, PaymentEvent, provider layer (Stripe / Flutterwave / PayPal / Mobile Money), webhooks
│   ├── reviews/           verified reviews (only from completed stays)
│   ├── notifications/     in-app notifications + email
│   ├── core/              permissions, errors, upload validation, ContactEnquiry, SiteContent, newsletter,
│   │   ├── admin_api.py   React admin endpoints
│   │   └── management/commands/seed_demo.py
│   ├── requirements.txt, build.sh, .env.example
├── frontend/
│   ├── src/
│   │   ├── components/    Navbar, Footer, SearchBar, PropertyCard, BookingPanel, AvailabilityCalendar, Modal, ui kit…
│   │   ├── pages/         public pages, auth/, dashboard/ (customer), owner/, admin/
│   │   ├── layouts/       MainLayout, DashboardLayout
│   │   ├── context/       Auth, Currency (USD/RWF), Wishlist
│   │   ├── services/      axios instance with JWT refresh + API modules
│   │   ├── hooks/ routes/ utils/
│   ├── package.json, vite.config.js, .env.example, vercel.json, public/_redirects
├── render.yaml            Render blueprint (API + PostgreSQL)
└── README.md
```

## 2. Prerequisites

Python 3.11+ (3.12 recommended), Node.js 18+ (20+ recommended), PostgreSQL 14+.

## 3. PostgreSQL configuration

```bash
# macOS: brew install postgresql@16 && brew services start postgresql@16
# Ubuntu: sudo apt install postgresql && sudo systemctl start postgresql
sudo -u postgres psql
```
```sql
CREATE USER stayfinder WITH PASSWORD 'stayfinder';
CREATE DATABASE rwanda_stayfinder OWNER stayfinder;
ALTER USER stayfinder CREATEDB;   -- lets the test runner create a test database
\q
```
Then set `DATABASE_URL=postgres://stayfinder:stayfinder@localhost:5432/rwanda_stayfinder` in `backend/.env`.

## 4. Backend setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                 # then edit values

python manage.py makemigrations accounts destinations properties bookings payments reviews notifications core
python manage.py migrate
python manage.py seed_demo           # demo destinations, categories, amenities, 10 listings, 3 users
python manage.py runserver           # http://localhost:8000
```

> The repository ships without migration files, so `makemigrations` must be run once (as above). Commit the
> generated `*/migrations/0001_initial.py` files afterwards so every environment uses the same schema.

### Admin account

Create your own superuser (they get the `admin` role automatically):
```bash
python manage.py createsuperuser
```
- React admin dashboard: http://localhost:5173/admin
- Django Admin: http://localhost:8000/django-admin/

### Sample login credentials (development only — delete before going live)

| Role     | Email                  | Password      |
|----------|------------------------|---------------|
| Admin    | admin@stayfinder.dev   | Admin@12345   |
| Owner    | owner@stayfinder.dev   | Owner@12345   |
| Customer | guest@stayfinder.dev   | Guest@12345   |

The demo owner owns all seeded listings. The customer has one completed stay (so you can test writing a review) and one pending request.

## 5. Frontend setup

```bash
cd frontend
npm install
cp .env.example .env                 # VITE_API_URL=http://localhost:8000/api
npm run dev                          # http://localhost:5173
npm run build                        # production build in dist/
```

## 6. API documentation

- Swagger UI: **http://localhost:8000/api/docs/**
- ReDoc: http://localhost:8000/api/redoc/
- OpenAPI schema: http://localhost:8000/api/schema/

Main endpoints:

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register/`, `register/owner/`, `login/`, `refresh/`, `logout/`, `forgot-password/`, `reset-password/`, `change-password/`; `GET/PATCH /api/auth/me/` |
| Properties | `GET /api/properties/` (search), `GET /api/properties/{id or slug}/`, `POST/PUT/PATCH/DELETE /api/properties/{id}/` (owner/admin), `POST …/submit/`, `GET/POST …/images/`, `GET …/availability/`, `GET …/calendar/` |
| Catalogue | `GET /api/destinations/`, `/api/categories/`, `/api/amenities/`, `/api/content/{key}/`, `/api/config/` |
| Bookings | `GET/POST /api/bookings/`, `GET /api/bookings/{id}/`, `POST /api/bookings/{id}/cancel/`, `POST /api/bookings/quote/` |
| Reviews | `GET/POST /api/properties/{id}/reviews/`, `GET /api/reviews/recent/` |
| Customer | `GET /api/customer/dashboard/`, `/api/wishlist/`, `/api/notifications/` |
| Owner | `GET /api/owner/dashboard/`, `/api/owner/properties/`, `/api/owner/rooms/`, `/api/owner/inventory/`, `/api/owner/bookings/` + `{id}/confirm|reject|cancel|complete/` |
| Admin | `GET /api/admin/dashboard/`, `GET /api/admin/properties/pending/`, `POST /api/admin/properties/{id}/approve|reject|suspend|settings/`, `/api/admin/bookings/`, `/api/admin/users/`, `/api/admin/reviews/`, `/api/admin/enquiries/` |
| Payments | `GET /api/payments/config/`, `POST /api/payments/initiate/`, `POST /api/payments/webhooks/{provider}/` |
| Other | `POST /api/contact/`, `POST /api/newsletter/` |

Search parameters: `q, destination, type, category, check_in, check_out, guests, rooms, min_price, max_price, amenities (comma-separated codes), featured, instant, sort (recommended|price_asc|price_desc|rating|newest), page`.

## 7. How booking & availability work

- **Inventory** for a room type on a night = its `RoomInventory` override for that date if one exists, otherwise `RoomType.total_units`. Owners close dates or change prices from **Owner → Availability**.
- Only **confirmed** and **completed** bookings use up inventory.
- **Instant booking** happens only when the owner picks it **and** an admin ticks *Live inventory verified*. The booking is confirmed straight away if rooms are free, otherwise it's refused with HTTP 409.
- **Booking request** (the default): saved as `pending` and never shown as confirmed until the owner or an admin confirms it. Availability is checked again when it's confirmed.
- **Overbooking protection:** booking creation and confirmation run inside `transaction.atomic()` and lock the affected `RoomType` rows with `SELECT … FOR UPDATE` (in a fixed order), so two requests at the same moment are handled one after the other. Database constraints add a second layer: check-out after check-in, unique booking reference, one line per room type, non-negative totals.
- Status flow: `pending → confirmed | rejected | cancelled`, `confirmed → cancelled | completed`. A customer can cancel a pending request straight away. For a confirmed booking they send a cancellation request, which the owner or an admin then handles.
- Demo listings carry `is_sample_data=True` and show a **"Demo listing · sample prices"** badge everywhere.

## 8. Payments (built in, switched off in v1)

No payment is taken in v1, and the interface says so wherever it matters. The payment layer is ready to switch on later:

1. Add the credentials to `backend/.env`:
   - Stripe: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
   - Flutterwave (cards + MTN/Airtel Mobile Money in Rwanda): `FLUTTERWAVE_SECRET_KEY`, `FLUTTERWAVE_WEBHOOK_HASH`
   - PayPal: `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID`
2. Write `create_checkout()` in `backend/payments/providers.py` (the TODO blocks show the exact API calls).
3. Register the webhook URL `https://<api-domain>/api/payments/webhooks/<stripe|flutterwave|paypal>/` with the provider.
4. Set `PAYMENTS_ENABLED=true`.

Webhook signatures are checked on the server: Stripe uses HMAC-SHA256 with a timestamp tolerance, and Flutterwave uses the `verif-hash` header. PayPal verification is a stub that rejects every webhook until you implement it. Events are stored once each (idempotent), and only a verified webhook can mark a payment as successful. Card numbers and CVVs are never stored.

## 9. Email

The default `EMAIL_BACKEND` is the **console backend**, which prints emails to the backend terminal instead of sending them. This covers password reset links and booking notifications. For real email, set `EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend` and the `EMAIL_*` values (for example from Brevo, SendGrid, Mailgun or Amazon SES). In-app notifications work either way.

## 10. Testing

```bash
cd backend
python manage.py test            # needs PostgreSQL; the concurrency test only runs on PostgreSQL
```
The tests cover registration, login, logout (token blacklisting), password reset, price quotes (tax and price overrides), instant booking, overlap rejection, back-to-back stays, closed dates, capacity checks, the request → confirm flow with the availability re-check, cancellation, duplicate prevention, object-level permissions, admin-only endpoints, search filters, date-availability search, and **two parallel bookings for the last room (exactly one succeeds)**.

Manual check of the whole journey: log in as `guest@` → search Kigali with dates → open *Kigali Serena Hotel* (instant) → Book Now → confirmation. Then open *Ruzizi Tented Lodge* (request) → submit → log in as `owner@` → **Bookings** → Confirm. Log in as `admin@` → **Properties → Pending** → approve *Huye Hills Guesthouse (Demo)*.

## 11. Deployment

### Backend on Render (or Railway)
- **Render:** push to GitHub → *New → Blueprint* → pick the repo (`render.yaml` creates the API and PostgreSQL). Then set `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS` and `FRONTEND_URL` to your real domains.
- **Railway:** add a PostgreSQL plugin and a service with root `backend`. Build with `./build.sh`, start with `gunicorn config.wsgi:application`, and set the same environment variables.
- `build.sh` installs the dependencies, runs `collectstatic` (served by WhiteNoise) and `migrate`.
- Production settings switch on automatically when `DJANGO_DEBUG=false`: HTTPS redirect, secure cookies, HSTS, nosniff and `X-Frame-Options: DENY`. The app refuses to start without `DJANGO_SECRET_KEY`.
- After the first deploy, open a shell and run `python manage.py createsuperuser`. Only run `seed_demo` on staging.

### Frontend on Vercel or Netlify
- Root directory `frontend`, build command `npm run build`, output folder `dist`.
- Environment variable: `VITE_API_URL=https://<your-api-domain>/api`.
- SPA routing is already set up (`vercel.json` and `public/_redirects`).

### Media files
Uploaded images go to `MEDIA_ROOT` on local disk, and most hosts wipe that disk on every deploy. For production, use object storage: `pip install django-storages boto3` and point `STORAGES["default"]` at S3, Cloudflare R2 or DigitalOcean Spaces (or use Cloudinary). Uploads are checked server-side: real JPEG, PNG or WEBP only, verified with Pillow, 5 MB maximum.

### CORS & hosts
`CORS_ALLOWED_ORIGINS` must list the exact frontend origin(s). `DJANGO_ALLOWED_HOSTS` and `DJANGO_CSRF_TRUSTED_ORIGINS` must list the API domain.

### Backups
Turn on the daily automated backups of your managed PostgreSQL (Render, Railway, Neon and Supabase all offer them, with point-in-time recovery on paid plans). Also take a weekly `pg_dump -Fc` to separate storage, back up the media bucket (versioning), and test a restore every quarter.

## 12. Security summary

Passwords are hashed with PBKDF2 and checked by Django's validators. JWTs are short-lived, refresh tokens rotate and are blacklisted on logout. Role-based permissions are enforced on every endpoint, owners can only touch their own properties, rooms, inventory and bookings, and prices are always calculated on the server (the client never sends totals). Sensitive endpoints are rate-limited (login, register, password reset, contact, booking). The app also has CORS allow-listing, upload validation, transactional booking logic, structured logging and a consistent JSON error handler. No secrets are in the frontend.

## 13. Before going live

- [ ] Replace the placeholder contact details, social links and legal templates (Terms and Privacy pages carry a "review with a lawyer" notice)
- [ ] Remove the demo users and run `seed_demo --reset` or delete the demo listings. Use real photos with permission from each property
- [ ] Configure SMTP email and object storage for media
- [ ] Set a real `USD_TO_RWF_RATE` or connect an exchange-rate source (RWF amounts are labelled as approximate)
- [ ] Agree terms with partner properties before listing them

## 14. Feature checklist

| Area | Status |
|---|---|
| All 18 public pages, responsive, with loading, empty and error states | ✅ |
| Search, filters (12 facilities, price, type, category, dates, guests, rooms) and 5 sort options, all handled by PostgreSQL | ✅ |
| Property details: gallery, rooms, calendar, OpenStreetMap map, policies, verified reviews, live booking panel | ✅ |
| JWT auth, registration from any country, forgot/reset password, profile, change password | ✅ |
| Instant and request booking modes, concurrency-safe, full status workflow | ✅ |
| Customer dashboard (bookings by status, details, cancellation requests, saved properties, notifications, profile) | ✅ |
| Owner dashboard (properties, approval submission, photos, rooms, prices, inventory, bookings, revenue, contact details) | ✅ |
| Admin dashboard (stats, approvals, users, bookings, reviews, enquiries, destinations, categories, facilities, FAQ) plus Django Admin | ✅ |
| Payment architecture, models and webhook verification | ✅ built, switched off |
| Real payment checkout calls | ⏳ needs provider credentials (see §8) |
| Real email delivery | ⏳ needs SMTP settings (see §9) |
