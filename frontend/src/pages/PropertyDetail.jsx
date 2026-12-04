import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  BedDouble, Clock, Coffee, Globe, Grid2x2, Heart, Mail, MapPin, Maximize, Phone, ShieldCheck, Star, Users,
} from "lucide-react";
import AmenityIcon from "../components/AmenityIcon";
import AvailabilityCalendar from "../components/AvailabilityCalendar";
import BookingPanel from "../components/BookingPanel";
import { Modal } from "../components/Modal";
import { DemoBadge, EmptyState, ErrorState, ImageWithFallback, PageLoader, RatingBadge } from "../components/ui";
import useFetch from "../hooks/useFetch";
import { propertyApi } from "../services";
import { useCurrency } from "../context/CurrencyContext";
import { useWishlist } from "../context/WishlistContext";
import { typeLabel } from "../utils/format";

const TYPE_HIGHLIGHTS = {
  hotel: "Hotel services such as reception, housekeeping and on-site dining.",
  lodge: "A lodge experience close to nature — ideal around national parks.",
  apartment: "Self-catering space, great for longer stays and families.",
  resort: "Resort facilities for relaxing days, often by the water.",
};

function Gallery({ images, name }) {
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  if (!images.length) return <ImageWithFallback alt={name} label={name} className="aspect-[16/7] w-full rounded-3xl" />;
  const show = (i) => { setIdx(i); setOpen(true); };
  return (
    <>
      <div className="grid h-[260px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-3xl sm:h-[440px]">
        {images.slice(0, 5).map((img, i) => (
          <button key={img.id} onClick={() => show(i)} className={`relative overflow-hidden ${i === 0 ? "col-span-4 row-span-2 sm:col-span-2" : "hidden sm:block"}`}>
            <ImageWithFallback src={img.url} alt={img.caption || `${name} photo ${i + 1}`} className="h-full w-full transition duration-500 hover:scale-105" />
          </button>
        ))}
      </div>
      <button className="btn-outline -mt-14 ml-4 relative z-10 py-2" onClick={() => show(0)}><Grid2x2 className="h-4 w-4" /> Show all {images.length} photos</button>
      <Modal open={open} onClose={() => setOpen(false)} title={`${name} — photo ${idx + 1} of ${images.length}`} size="max-w-5xl">
        <ImageWithFallback src={images[idx]?.url} alt={images[idx]?.caption || name} className="max-h-[70vh] w-full rounded-xl object-contain" />
        {images[idx]?.caption && <p className="mt-2 text-sm text-muted">{images[idx].caption}</p>}
        <div className="mt-4 flex gap-2 overflow-x-auto">
          {images.map((img, i) => (
            <button key={img.id} onClick={() => setIdx(i)} className={`shrink-0 overflow-hidden rounded-lg ring-2 ${i === idx ? "ring-forest" : "ring-transparent"}`}>
              <ImageWithFallback src={img.url} alt="" className="h-16 w-24" />
            </button>
          ))}
        </div>
      </Modal>
    </>
  );
}

function Reviews({ propertyId }) {
  const { data, loading } = useFetch(() => propertyApi.reviews(propertyId), [propertyId]);
  if (loading) return null;
  const list = data?.results || [];
  if (!list.length) return <p className="text-sm text-muted">No verified reviews yet. Reviews can only be written by guests after a completed stay.</p>;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {list.map((r) => (
        <article key={r.id} className="rounded-2xl border border-line p-5">
          <div className="flex items-center justify-between">
            <div className="flex gap-0.5">{Array.from({ length: 5 }).map((_, i) => <Star key={i} className={`h-4 w-4 ${i < r.rating ? "fill-gold text-gold" : "text-line"}`} />)}</div>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-700"><ShieldCheck className="h-3.5 w-3.5" /> Verified stay</span>
          </div>
          <h4 className="mt-2 font-sans font-semibold">{r.title}</h4>
          <p className="mt-1 text-sm text-ink/80">{r.comment}</p>
          <p className="mt-3 text-xs text-muted">{r.author_name}{r.author_country && ` · ${r.author_country}`} · stayed {r.stay_month}</p>
          {r.owner_reply && <p className="mt-3 rounded-xl bg-cream p-3 text-xs"><span className="font-semibold">Response from the property: </span>{r.owner_reply}</p>}
        </article>
      ))}
    </div>
  );
}

function MapEmbed({ lat, lng, name }) {
  if (lat == null || lng == null) return <p className="text-sm text-muted">Map location not provided.</p>;
  const la = Number(lat), lo = Number(lng);
  const bbox = [lo - 0.03, la - 0.018, lo + 0.03, la + 0.018].join(",");
  return (
    <div className="overflow-hidden rounded-2xl border border-line">
      <iframe title={`Map showing ${name}`} className="h-72 w-full" loading="lazy"
        src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${la},${lo}`} />
      <a className="block bg-white px-4 py-2 text-xs text-forest underline" target="_blank" rel="noreferrer"
        href={`https://www.openstreetmap.org/?mlat=${la}&mlon=${lo}#map=14/${la}/${lo}`}>Open larger map</a>
    </div>
  );
}

const Section = ({ title, children, id }) => (
  <section id={id} className="border-t border-line py-8"><h2 className="mb-5 text-2xl font-semibold">{title}</h2>{children}</section>
);

export default function PropertyDetail() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const { format } = useCurrency();
  const { ids, toggle } = useWishlist();
  const { data: p, loading, error, reload } = useFetch(() => propertyApi.get(slug), [slug]);
  const [form, setForm] = useState({
    check_in: params.get("check_in") || "", check_out: params.get("check_out") || "",
    guests: params.get("guests") || "2", rooms: params.get("rooms") || "1", room_type: "",
  });

  useEffect(() => {
    if (p) {
      document.title = `${p.name} — Rwanda Stayfinder`;
      if (!form.room_type && p.room_types?.length) {
        const per = Math.ceil(Number(form.guests || 1) / Number(form.rooms || 1));
        const fit = p.room_types.find((r) => r.max_guests >= per) || p.room_types[0];
        setForm((f) => ({ ...f, room_type: fit.id }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p]);

  if (loading) return <PageLoader label="Loading property…" />;
  if (error) return <div className="container-x py-16"><ErrorState message={error} onRetry={reload} /></div>;
  if (!p) return null;

  const pickDate = (d) => setForm((f) => (!f.check_in || f.check_out || d <= f.check_in ? { ...f, check_in: d, check_out: "" } : { ...f, check_out: d }));
  const selectRoom = (id) => { setForm((f) => ({ ...f, room_type: id })); document.getElementById("booking-panel")?.scrollIntoView({ behavior: "smooth", block: "center" }); };
  const saved = ids.has(p.id);

  return (
    <div className="container-x py-8 pb-28 lg:pb-8">
      <nav className="mb-4 text-sm text-muted" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-forest">Home</Link> / <Link to={`/search?destination=${p.destination.slug}`} className="hover:text-forest">{p.destination.name}</Link> / <span className="text-ink">{p.name}</span>
      </nav>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-forest-50 px-3 py-1 text-xs font-semibold text-forest">{p.category || typeLabel(p.property_type)}</span>
            {p.star_rating && <span className="flex">{Array.from({ length: p.star_rating }).map((_, i) => <Star key={i} className="h-4 w-4 fill-gold text-gold" />)}</span>}
            {p.is_sample_data && <DemoBadge />}
            {p.status !== "approved" && <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">Preview · {p.status}</span>}
          </div>
          <h1 className="mt-3 text-3xl font-semibold sm:text-5xl">{p.name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted">
            <span className="flex items-center gap-1"><MapPin className="h-4 w-4" /> {p.address ? `${p.address}, ` : ""}{p.destination.name}</span>
            <RatingBadge rating={p.avg_rating} count={p.review_count} />
          </p>
        </div>
        <button onClick={() => toggle(p.id)} className="btn-outline self-start" aria-pressed={saved}>
          <Heart className={`h-4 w-4 ${saved ? "fill-red-600 text-red-600" : ""}`} /> {saved ? "Saved" : "Save"}
        </button>
      </div>

      <Gallery images={p.images || []} name={p.name} />

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          <section className="pb-8">
            <h2 className="mb-3 text-2xl font-semibold">About this {typeLabel(p.property_type).toLowerCase()}</h2>
            {TYPE_HIGHLIGHTS[p.property_type] && <p className="mb-3 text-sm font-medium text-forest">{TYPE_HIGHLIGHTS[p.property_type]}</p>}
            <p className="whitespace-pre-line leading-relaxed text-ink/80">{p.description}</p>
          </section>

          <Section title="Facilities & amenities">
            {p.amenities?.length ? (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {p.amenities.map((a) => <li key={a.code} className="flex items-center gap-2.5 text-sm"><span className="rounded-lg bg-forest-50 p-2 text-forest"><AmenityIcon code={a.code} /></span>{a.name}</li>)}
              </ul>
            ) : <p className="text-sm text-muted">The property has not listed its facilities yet.</p>}
          </Section>

          <Section title="Rooms" id="rooms">
            {p.room_types?.length ? (
              <div className="space-y-4">
                {p.room_types.map((r) => (
                  <article key={r.id} className={`flex flex-col overflow-hidden rounded-2xl border sm:flex-row ${form.room_type === r.id ? "border-forest ring-2 ring-forest/15" : "border-line"}`}>
                    <ImageWithFallback src={r.image} alt={r.name} label={r.name} className="h-44 w-full sm:h-auto sm:w-56" />
                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="text-lg font-semibold">{r.name}</h3>
                      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                        <li className="flex items-center gap-1"><Users className="h-4 w-4" /> Up to {r.max_guests} guests</li>
                        {r.bed_configuration && <li className="flex items-center gap-1"><BedDouble className="h-4 w-4" /> {r.bed_configuration}</li>}
                        {r.size_sqm && <li className="flex items-center gap-1"><Maximize className="h-4 w-4" /> {r.size_sqm} m²</li>}
                        {r.breakfast_included && <li className="flex items-center gap-1 text-emerald-700"><Coffee className="h-4 w-4" /> Breakfast included</li>}
                      </ul>
                      {r.description && <p className="mt-2 text-sm text-ink/75">{r.description}</p>}
                      <div className="mt-auto flex items-end justify-between pt-4">
                        <p><span className="text-xl font-semibold text-forest">{format(r.price_per_night, p.currency)}</span> <span className="text-sm text-muted">/ night</span></p>
                        <button className={form.room_type === r.id ? "btn-primary py-2" : "btn-outline py-2"} onClick={() => selectRoom(r.id)}>
                          {form.room_type === r.id ? "Selected" : "Select"}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : <EmptyState title="No rooms listed" message="This property has not added rooms yet." />}
          </Section>

          <Section title="Availability calendar">
            <div className="max-w-md"><AvailabilityCalendar propertyId={p.id} onPick={pickDate} selected={form} /></div>
            <p className="mt-2 text-xs text-muted">Tap a date to set check-in, then another to set check-out.</p>
          </Section>

          <Section title="Policies">
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="flex gap-3"><Clock className="h-5 w-5 text-forest" /><div><p className="font-semibold">Check-in / check-out</p><p className="text-sm text-muted">Check-in from {p.check_in_time?.slice(0, 5)} · Check-out by {p.check_out_time?.slice(0, 5)}</p></div></div>
              <div className="flex gap-3"><ShieldCheck className="h-5 w-5 text-forest" /><div><p className="font-semibold">Cancellation</p><p className="whitespace-pre-line text-sm text-muted">{p.cancellation_policy || "Ask the property for its cancellation policy."}</p></div></div>
              {p.house_rules && <div className="flex gap-3 sm:col-span-2"><Grid2x2 className="h-5 w-5 text-forest" /><div><p className="font-semibold">House rules</p><p className="whitespace-pre-line text-sm text-muted">{p.house_rules}</p></div></div>}
            </div>
          </Section>

          <Section title="Location">
            <MapEmbed lat={p.latitude} lng={p.longitude} name={p.name} />
          </Section>

          <Section title="Contact">
            <ul className="space-y-2 text-sm">
              {p.owner_name && <li className="font-semibold">{p.owner_name}</li>}
              {p.contact_email && <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-forest" /> <a href={`mailto:${p.contact_email}`} className="text-forest underline">{p.contact_email}</a></li>}
              {p.contact_phone && <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-forest" /> {p.contact_phone}</li>}
              {p.website && <li className="flex items-center gap-2"><Globe className="h-4 w-4 text-forest" /> <a href={p.website} target="_blank" rel="noreferrer" className="text-forest underline">Website</a></li>}
            </ul>
            <Link to={`/contact?property=${p.id}&name=${encodeURIComponent(p.name)}`} className="btn-outline mt-4">Send an enquiry</Link>
          </Section>

          <Section title={`Verified reviews${p.review_count ? ` (${p.review_count})` : ""}`}>
            <Reviews propertyId={p.id} />
          </Section>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <BookingPanel property={p} form={form} setForm={setForm} />
        </aside>
      </div>

      {/* Mobile sticky bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-line bg-white p-3 lg:hidden">
        <p className="text-sm"><span className="font-semibold text-forest">{format(p.min_price, p.currency)}</span> <span className="text-muted">/ night from</span></p>
        <button className="btn-primary" onClick={() => document.getElementById("booking-panel")?.scrollIntoView({ behavior: "smooth", block: "start" })}>Check dates</button>
      </div>
    </div>
  );
}
