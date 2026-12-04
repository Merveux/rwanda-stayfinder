import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, CalendarDays, Lock, Users } from "lucide-react";
import { Alert, DemoBadge, ErrorState, Field, ImageWithFallback, PageLoader, Spinner } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useCurrency } from "../context/CurrencyContext";
import useFetch from "../hooks/useFetch";
import { bookingApi, propertyApi } from "../services";
import { apiErrorMessage, applyFieldErrors } from "../utils/errors";
import { formatDate, propertyUrl } from "../utils/format";

export default function Checkout() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { format } = useCurrency();
  const [submitError, setSubmitError] = useState("");

  const sel = {
    property: params.get("property"), check_in: params.get("check_in"), check_out: params.get("check_out"),
    guests: Number(params.get("guests") || 1), rooms: [{ room_type: params.get("room_type"), quantity: Number(params.get("rooms") || 1) }],
  };
  const valid = sel.property && sel.check_in && sel.check_out && sel.rooms[0].room_type;

  const { data: property, loading: pLoading, error: pError } = useFetch(() => propertyApi.get(sel.property), [sel.property], { enabled: !!valid });
  const { data: quote, loading: qLoading, error: qError } = useFetch(() => bookingApi.quote(sel), [params.toString()], { enabled: !!valid });

  const { register, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { guest_full_name: "", guest_email: "", guest_phone: "", guest_country: "", estimated_arrival_time: "", special_requests: "", accept_terms: false },
  });
  useEffect(() => {
    if (user) reset((v) => ({ ...v, guest_full_name: user.full_name, guest_email: user.email, guest_phone: user.phone || "", guest_country: user.country || "" }));
  }, [user, reset]);

  if (!valid) return <div className="container-x py-16"><ErrorState message="Your booking details are incomplete. Please start again from a property page." /></div>;
  if (pLoading || qLoading) return <PageLoader label="Preparing your booking…" />;
  if (pError || qError) return <div className="container-x py-16"><ErrorState message={pError || qError} /><Link to="/search" className="btn-outline mt-4">Back to search</Link></div>;

  const instant = quote.booking_mode === "instant";
  const blocked = instant && !quote.all_available;
  const cur = quote.currency;

  const onSubmit = async (values) => {
    setSubmitError("");
    try {
      const booking = await bookingApi.create({ ...sel, ...values });
      navigate(`/booking/confirmation/${booking.id}`, { replace: true });
    } catch (err) {
      if (!applyFieldErrors(err, setError) || err.response?.status !== 400) setSubmitError(apiErrorMessage(err));
    }
  };

  return (
    <div className="container-x py-10">
      <Link to={`${propertyUrl(property)}?check_in=${sel.check_in}&check_out=${sel.check_out}&guests=${sel.guests}&rooms=${sel.rooms[0].quantity}`} className="btn-ghost -ml-3 mb-4"><ArrowLeft className="h-4 w-4" /> Back to property</Link>
      <h1 className="text-3xl font-semibold sm:text-4xl">{instant ? "Complete your booking" : "Send your booking request"}</h1>
      <p className="mt-2 text-muted">{instant
        ? "This property offers instant booking: your stay is confirmed as soon as you submit."
        : "This property confirms each request. Your booking is not confirmed until the property or our team accepts it."}</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
        <form onSubmit={handleSubmit(onSubmit)} className="card space-y-5 p-6 sm:p-8" noValidate>
          <h2 className="text-xl font-semibold">Guest details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="gn" error={errors.guest_full_name?.message} required>
              <input id="gn" className={`input ${errors.guest_full_name ? "input-error" : ""}`} {...register("guest_full_name", { required: "Enter the lead guest's name." })} />
            </Field>
            <Field label="Email" htmlFor="ge" error={errors.guest_email?.message} required>
              <input id="ge" type="email" className={`input ${errors.guest_email ? "input-error" : ""}`} {...register("guest_email", { required: "Enter an email.", pattern: { value: /^\S+@\S+\.\S+$/, message: "Enter a valid email." } })} />
            </Field>
            <Field label="Phone (with country code)" htmlFor="gp" error={errors.guest_phone?.message} hint="e.g. +447700900123" required>
              <input id="gp" type="tel" className={`input ${errors.guest_phone ? "input-error" : ""}`} {...register("guest_phone", { required: "Enter a phone number.", pattern: { value: /^\+[1-9]\d{6,14}$/, message: "Use international format starting with +." } })} />
            </Field>
            <Field label="Country of residence" htmlFor="gc" error={errors.guest_country?.message}>
              <input id="gc" className="input" {...register("guest_country")} />
            </Field>
            <Field label="Estimated arrival time" htmlFor="ga" hint="Optional, e.g. 15:00 or 'late evening flight'">
              <input id="ga" className="input" {...register("estimated_arrival_time")} />
            </Field>
          </div>
          <Field label="Special requests" htmlFor="gs" hint="Optional. Requests are not guaranteed, but the property will try to help.">
            <textarea id="gs" rows={4} className="input" maxLength={2000} {...register("special_requests")} />
          </Field>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#174B3B]" {...register("accept_terms", { required: "Please accept the terms to continue." })} />
            <span>I accept the <Link to="/terms" target="_blank" className="text-forest underline">Terms and Conditions</Link> and <Link to="/privacy" target="_blank" className="text-forest underline">Privacy Policy</Link>, and the property's cancellation policy.</span>
          </label>
          {errors.accept_terms && <p className="field-error">{errors.accept_terms.message}</p>}

          <Alert tone="info"><Lock className="mr-1 inline h-4 w-4" /> No payment is taken on this website. The property will tell you how and when to pay after confirming.</Alert>
          {blocked && <Alert tone="error">These rooms are no longer available for your dates. Please go back and choose other dates.</Alert>}
          {submitError && <Alert tone="error">{submitError}</Alert>}

          <button type="submit" className="btn-primary w-full py-3.5 text-base" disabled={isSubmitting || blocked}>
            {isSubmitting && <Spinner className="h-4 w-4" />} {instant ? "Confirm booking" : "Submit booking request"}
          </button>
        </form>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="card overflow-hidden">
            <ImageWithFallback src={property.images?.[0]?.url} alt={property.name} label={property.name} className="h-44 w-full" />
            <div className="p-6">
              <h2 className="text-xl font-semibold">{property.name}</h2>
              <p className="text-sm text-muted">{property.destination.name}</p>
              {property.is_sample_data && <DemoBadge className="mt-2" />}
              <ul className="mt-4 space-y-2 text-sm">
                <li className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-forest" /> {formatDate(sel.check_in)} → {formatDate(sel.check_out)} ({quote.nights} {quote.nights === 1 ? "night" : "nights"})</li>
                <li className="flex items-center gap-2"><Users className="h-4 w-4 text-forest" /> {sel.guests} {sel.guests === 1 ? "guest" : "guests"}</li>
              </ul>
              <div className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
                {quote.lines.map((l) => (
                  <div key={l.room_type_id} className="flex justify-between gap-3"><span className="text-muted">{l.quantity} × {l.room_type_name}</span><span>{format(l.line_total, cur)}</span></div>
                ))}
                {Number(quote.tax_amount) > 0 && <div className="flex justify-between"><span className="text-muted">Taxes ({Number(quote.tax_rate)}%)</span><span>{format(quote.tax_amount, cur)}</span></div>}
                {Number(quote.service_fee_amount) > 0 && <div className="flex justify-between"><span className="text-muted">Service fee</span><span>{format(quote.service_fee_amount, cur)}</span></div>}
                <div className="flex justify-between border-t border-line pt-3 text-base font-semibold"><span>Total estimated</span><span className="text-forest">{format(quote.total_amount, cur)}</span></div>
                <p className="text-xs text-muted">Charged in {cur}. {!instant && "Final price is confirmed by the property."}</p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
