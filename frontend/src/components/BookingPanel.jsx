import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Clock, Zap } from "lucide-react";
import { bookingApi } from "../services";
import { useCurrency } from "../context/CurrencyContext";
import { apiErrorMessage } from "../utils/errors";
import { addDays, todayISO } from "../utils/format";
import { Alert, Spinner } from "./ui";

/**
 * Right-hand booking panel. State lives in the parent so the room list and calendar can update it.
 * form = { check_in, check_out, guests, rooms, room_type }
 */
export default function BookingPanel({ property, form, setForm }) {
  const navigate = useNavigate();
  const { format } = useCurrency();
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const rooms = property.room_types || [];
  const cur = property.currency;

  const set = (k) => (e) => {
    const v = e.target.value;
    setForm((f) => {
      const n = { ...f, [k]: v };
      if (k === "check_in" && v && (!f.check_out || f.check_out <= v)) n.check_out = addDays(v, 2);
      return n;
    });
  };

  const ready = form.check_in && form.check_out && form.check_out > form.check_in && form.room_type && Number(form.guests) > 0 && Number(form.rooms) > 0;

  useEffect(() => {
    if (!ready) { setQuote(null); setError(""); return; }
    let cancelled = false;
    setLoading(true);
    setError("");
    const t = setTimeout(() => {
      bookingApi.quote({
        property: property.id, check_in: form.check_in, check_out: form.check_out, guests: Number(form.guests),
        rooms: [{ room_type: form.room_type, quantity: Number(form.rooms) }],
      })
        .then((q) => !cancelled && setQuote(q))
        .catch((e) => { if (!cancelled) { setQuote(null); setError(apiErrorMessage(e)); } })
        .finally(() => !cancelled && setLoading(false));
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [ready, form.check_in, form.check_out, form.guests, form.rooms, form.room_type, property.id]);

  const instant = quote ? quote.booking_mode === "instant" : property.instant_booking;
  const canBook = quote && (quote.all_available || !instant);

  const book = () => {
    const qs = new URLSearchParams({
      property: property.id, slug: property.slug, check_in: form.check_in, check_out: form.check_out,
      guests: form.guests, rooms: form.rooms, room_type: form.room_type,
    });
    navigate(`/checkout?${qs}`);
  };

  const minPrice = property.min_price;

  return (
    <div className="card p-5 sm:p-6" id="booking-panel">
      <div className="flex items-baseline justify-between">
        <p><span className="text-2xl font-semibold text-forest">{format(quote?.lines?.[0]?.average_nightly_rate ?? minPrice, cur)}</span> <span className="text-sm text-muted">/ night</span></p>
        <span className="text-xs text-muted">Prices in {cur}</span>
      </div>
      <p className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${instant ? "bg-forest-50 text-forest" : "bg-gold-50 text-gold-600"}`}>
        {instant ? <><Zap className="h-3.5 w-3.5" /> Instant booking</> : <><Clock className="h-3.5 w-3.5" /> Booking request · confirmed by the property</>}
      </p>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="bp-in">Check-in</label>
          <input id="bp-in" type="date" className="input" min={todayISO()} value={form.check_in} onChange={set("check_in")} />
        </div>
        <div>
          <label className="label" htmlFor="bp-out">Check-out</label>
          <input id="bp-out" type="date" className="input" min={form.check_in ? addDays(form.check_in, 1) : todayISO()} value={form.check_out} onChange={set("check_out")} />
        </div>
        <div>
          <label className="label" htmlFor="bp-guests">Guests</label>
          <input id="bp-guests" type="number" min="1" max="50" className="input" value={form.guests} onChange={set("guests")} />
        </div>
        <div>
          <label className="label" htmlFor="bp-rooms">Rooms</label>
          <input id="bp-rooms" type="number" min="1" max="20" className="input" value={form.rooms} onChange={set("rooms")} />
        </div>
        <div className="col-span-2">
          <label className="label" htmlFor="bp-room">Room type</label>
          <select id="bp-room" className="input" value={form.room_type} onChange={set("room_type")}>
            <option value="">Choose a room</option>
            {rooms.map((r) => <option key={r.id} value={r.id}>{r.name} · sleeps {r.max_guests} · {format(r.price_per_night, cur)}</option>)}
          </select>
        </div>
      </div>

      <div className="mt-5" aria-live="polite">
        {!ready && <p className="text-sm text-muted">Choose dates and a room to see the total.</p>}
        {loading && <p className="flex items-center gap-2 text-sm text-muted"><Spinner className="h-4 w-4" /> Checking availability…</p>}
        {error && !loading && <Alert tone="error">{error}</Alert>}
        {quote && !loading && (
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted">{format(quote.lines[0].average_nightly_rate, cur)} × {quote.nights} {quote.nights === 1 ? "night" : "nights"} × {quote.rooms_count} {quote.rooms_count === 1 ? "room" : "rooms"}</span><span>{format(quote.subtotal, cur)}</span></div>
            {Number(quote.tax_amount) > 0 && <div className="flex justify-between"><span className="text-muted">Taxes ({Number(quote.tax_rate)}%)</span><span>{format(quote.tax_amount, cur)}</span></div>}
            {Number(quote.service_fee_amount) > 0 && <div className="flex justify-between"><span className="text-muted">Service fee ({Number(quote.service_fee_rate)}%)</span><span>{format(quote.service_fee_amount, cur)}</span></div>}
            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><span>Total estimated amount</span><span className="text-forest">{format(quote.total_amount, cur)}</span></div>
            {quote.all_available ? (
              <p className="flex items-center gap-1.5 text-xs text-emerald-700"><CheckCircle2 className="h-4 w-4" /> {instant ? "Available — confirmed instantly." : "Rooms appear free. Final availability is confirmed by the property."}</p>
            ) : instant ? (
              <Alert tone="warning">Not enough rooms of this type are free for these dates. Try other dates or another room.</Alert>
            ) : (
              <Alert tone="warning">Our inventory shows this room as full, but you can still send a request and the property will reply.</Alert>
            )}
            {quote.is_sample_data && <p className="text-xs text-gold-600">Demo listing: prices are illustrative only.</p>}
          </div>
        )}
      </div>

      <button className="btn-primary mt-5 w-full py-3.5 text-base" disabled={!canBook || loading} onClick={book}>
        {instant ? "Book Now" : "Book Now — send request"}
      </button>
      <p className="mt-2 text-center text-xs text-muted">No payment is taken now.</p>
    </div>
  );
}
