import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Mail, Phone, Star } from "lucide-react";
import { ConfirmDialog } from "../../components/Modal";
import { Alert, DemoBadge, ErrorState, Field, PageLoader, Spinner, StatusBadge } from "../../components/ui";
import useFetch from "../../hooks/useFetch";
import { bookingApi, propertyApi } from "../../services";
import { apiErrorMessage } from "../../utils/errors";
import { formatDate, formatMoney, typePath } from "../../utils/format";

function ReviewForm({ booking, onDone }) {
  const [rating, setRating] = useState(5);
  const [error, setError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm();
  const onSubmit = async (v) => {
    setError("");
    try { await propertyApi.addReview(booking.property, { ...v, rating, booking: booking.id }); onDone(); }
    catch (e) { setError(apiErrorMessage(e)); }
  };
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-6">
      <h2 className="text-xl font-semibold">Review your stay</h2>
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} onClick={() => setRating(n)} role="radio" aria-checked={rating === n} aria-label={`${n} stars`}>
            <Star className={`h-7 w-7 ${n <= rating ? "fill-gold text-gold" : "text-line"}`} />
          </button>
        ))}
      </div>
      <Field label="Title" htmlFor="rt" error={errors.title?.message}><input id="rt" className="input" {...register("title", { required: "Add a short title." })} /></Field>
      <Field label="Your review" htmlFor="rc" error={errors.comment?.message}><textarea id="rc" rows={4} className="input" {...register("comment", { required: "Tell other travellers about your stay.", minLength: { value: 20, message: "Please write at least 20 characters." } })} /></Field>
      {error && <Alert tone="error">{error}</Alert>}
      <button className="btn-primary" disabled={isSubmitting}>{isSubmitting && <Spinner className="h-4 w-4" />} Publish review</button>
    </form>
  );
}

export default function BookingDetail() {
  const { id } = useParams();
  const { data: b, loading, error, reload, setData } = useFetch(() => bookingApi.get(id), [id]);
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState("");
  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const canCancel = (b.status === "pending" || b.status === "confirmed") && !b.cancellation_requested;
  const cancel = async (reason) => {
    try {
      const updated = await bookingApi.cancel(b.id, reason);
      setData(updated);
      setMsg(updated.status === "cancelled" ? "Your request has been cancelled." : "Cancellation request sent to the property. They will process it under their cancellation policy.");
    } catch (e) { setMsg(apiErrorMessage(e)); }
  };

  return (
    <>
      <Link to="/dashboard/bookings" className="btn-ghost -ml-3 mb-3"><ArrowLeft className="h-4 w-4" /> All bookings</Link>
      <div className="card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muted">Booking {b.reference}</p>
            <h1 className="text-2xl font-semibold sm:text-3xl"><Link to={`/${typePath(b.property_type)}/${b.property_slug}`} className="hover:text-forest">{b.property_name}</Link></h1>
            <p className="text-sm text-muted">{b.property_destination}</p>
            <div className="mt-2 flex flex-wrap gap-2"><StatusBadge status={b.status} />{b.cancellation_requested && <StatusBadge status="pending" label="Cancellation requested" />}{b.is_sample_data && <DemoBadge />}</div>
          </div>
          {canCancel && <button className="btn-outline text-red-700" onClick={() => setConfirm(true)}>{b.status === "pending" ? "Cancel request" : "Request cancellation"}</button>}
        </div>

        {msg && <Alert tone="info" className="mt-5">{msg}</Alert>}
        {b.status === "pending" && <Alert tone="warning" className="mt-5">Waiting for the property to confirm. This booking is not confirmed yet.</Alert>}
        {b.owner_message && <Alert tone="info" className="mt-5"><strong>Message from the property:</strong> {b.owner_message}</Alert>}

        <dl className="mt-6 grid gap-5 text-sm sm:grid-cols-3">
          <div><dt className="text-muted">Check-in</dt><dd className="font-semibold">{formatDate(b.check_in)}</dd></div>
          <div><dt className="text-muted">Check-out</dt><dd className="font-semibold">{formatDate(b.check_out)}</dd></div>
          <div><dt className="text-muted">Nights</dt><dd className="font-semibold">{b.nights}</dd></div>
          <div><dt className="text-muted">Guests</dt><dd className="font-semibold">{b.guests}</dd></div>
          <div><dt className="text-muted">Booking type</dt><dd className="font-semibold">{b.booking_mode === "instant" ? "Instant booking" : "Booking request"}</dd></div>
          <div><dt className="text-muted">Payment</dt><dd className="font-semibold capitalize">{b.payment_status.replace(/_/g, " ")}</dd></div>
          <div className="sm:col-span-3"><dt className="text-muted">Lead guest</dt><dd className="font-semibold">{b.guest_full_name} · {b.guest_email} · {b.guest_phone}</dd></div>
          {b.special_requests && <div className="sm:col-span-3"><dt className="text-muted">Special requests</dt><dd>{b.special_requests}</dd></div>}
        </dl>

        <div className="mt-6 space-y-2 border-t border-line pt-5 text-sm">
          {b.rooms.map((r) => <div key={r.room_type} className="flex justify-between"><span>{r.quantity} × {r.room_type_name} ({formatMoney(r.average_nightly_rate, b.currency)}/night avg)</span><span>{formatMoney(r.line_total, b.currency)}</span></div>)}
          {Number(b.tax_amount) > 0 && <div className="flex justify-between text-muted"><span>Taxes</span><span>{formatMoney(b.tax_amount, b.currency)}</span></div>}
          {Number(b.service_fee_amount) > 0 && <div className="flex justify-between text-muted"><span>Service fee</span><span>{formatMoney(b.service_fee_amount, b.currency)}</span></div>}
          <div className="flex justify-between text-lg font-semibold"><span>Total</span><span className="text-forest">{formatMoney(b.total_amount, b.currency)}</span></div>
        </div>

        {(b.property_contact_email || b.property_contact_phone) && (
          <div className="mt-6 rounded-xl bg-cream p-4 text-sm">
            <p className="font-semibold">Property contact</p>
            {b.property_contact_email && <p className="mt-1 flex items-center gap-2"><Mail className="h-4 w-4" /> {b.property_contact_email}</p>}
            {b.property_contact_phone && <p className="mt-1 flex items-center gap-2"><Phone className="h-4 w-4" /> {b.property_contact_phone}</p>}
          </div>
        )}
      </div>

      {b.status === "completed" && !b.has_review && <div className="mt-6"><ReviewForm booking={b} onDone={reload} /></div>}
      {b.has_review && <Alert tone="success" className="mt-6">Thank you for reviewing your stay.</Alert>}

      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={cancel} danger
        title={b.status === "pending" ? "Cancel this request?" : "Request cancellation?"}
        message={b.status === "pending" ? "The property will be told you no longer need the rooms." : "The property will review your request under its cancellation policy. Charges may apply."}
        confirmLabel={b.status === "pending" ? "Cancel request" : "Send request"} withInput inputLabel="Reason (optional)" />
    </>
  );
}
