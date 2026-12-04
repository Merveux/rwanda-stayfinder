import { Link, useParams } from "react-router-dom";
import { CheckCircle2, Hourglass } from "lucide-react";
import { DemoBadge, ErrorState, PageLoader, StatusBadge } from "../components/ui";
import useFetch from "../hooks/useFetch";
import { bookingApi } from "../services";
import { formatDate, formatMoney } from "../utils/format";

export default function Confirmation() {
  const { id } = useParams();
  const { data: b, loading, error } = useFetch(() => bookingApi.get(id), [id]);
  if (loading) return <PageLoader />;
  if (error) return <div className="container-x py-16"><ErrorState message={error} /></div>;

  const confirmed = b.status === "confirmed";
  return (
    <div className="container-x max-w-3xl py-14">
      <div className="card p-8 text-center sm:p-12 fade-in">
        <div className={`mx-auto inline-flex rounded-full p-4 ${confirmed ? "bg-emerald-50 text-emerald-700" : "bg-gold-50 text-gold-600"}`}>
          {confirmed ? <CheckCircle2 className="h-10 w-10" /> : <Hourglass className="h-10 w-10" />}
        </div>
        <h1 className="mt-5 text-3xl font-semibold sm:text-4xl">{confirmed ? "Your booking is confirmed" : "Your booking request has been sent"}</h1>
        <p className="mx-auto mt-3 max-w-lg text-muted">
          {confirmed
            ? `${b.property_name} has your reservation. You can see all the details in your dashboard at any time.`
            : `${b.property_name} will check availability and reply. Your booking is not confirmed yet — we will notify you by email and in your dashboard.`}
        </p>
        <p className="mt-6 text-sm text-muted">Booking reference</p>
        <p className="font-display text-3xl font-semibold tracking-wider text-forest">{b.reference}</p>
        <div className="mt-2"><StatusBadge status={b.status} /></div>
        {b.is_sample_data && <DemoBadge className="mt-3" />}

        <dl className="mx-auto mt-8 grid max-w-md grid-cols-2 gap-4 text-left text-sm">
          <div><dt className="text-muted">Check-in</dt><dd className="font-semibold">{formatDate(b.check_in)}</dd></div>
          <div><dt className="text-muted">Check-out</dt><dd className="font-semibold">{formatDate(b.check_out)}</dd></div>
          <div><dt className="text-muted">Guests</dt><dd className="font-semibold">{b.guests}</dd></div>
          <div><dt className="text-muted">Rooms</dt><dd className="font-semibold">{b.rooms.map((r) => `${r.quantity} × ${r.room_type_name}`).join(", ")}</dd></div>
          <div className="col-span-2 border-t border-line pt-3"><dt className="text-muted">Total estimated amount</dt><dd className="text-xl font-semibold text-forest">{formatMoney(b.total_amount, b.currency)}</dd></div>
        </dl>
        <p className="mt-4 text-xs text-muted">No payment has been taken. The property will explain how to pay.</p>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to={`/dashboard/bookings/${b.id}`} className="btn-primary">View booking</Link>
          <Link to="/search" className="btn-outline">Keep exploring</Link>
        </div>
      </div>
    </div>
  );
}
