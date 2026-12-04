import { Link } from "react-router-dom";
import { AlertTriangle, Building2, CalendarCheck, Clock, DollarSign, Plus } from "lucide-react";
import BookingRow from "../../components/BookingRow";
import { Alert, EmptyState, ErrorState, PageLoader, StatCard } from "../../components/ui";
import { PageTitle } from "../../layouts/DashboardLayout";
import useFetch from "../../hooks/useFetch";
import { ownerApi } from "../../services";
import { formatMoney } from "../../utils/format";

export default function OwnerOverview() {
  const { data, loading, error, reload } = useFetch(() => ownerApi.dashboard(), []);
  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const revenue = Object.entries(data.estimated_revenue);
  return (
    <>
      <PageTitle title="Owner dashboard" subtitle="Your properties and booking activity at a glance."
        action={<Link to="/owner/properties/new" className="btn-gold"><Plus className="h-4 w-4" /> Add property</Link>} />
      {data.properties.total === 0 && (
        <EmptyState icon={Building2} title="Add your first property" message="Create a listing with photos and rooms, then submit it for approval."
          action={<Link to="/owner/properties/new" className="btn-primary">Add property</Link>} />
      )}
      {data.properties.total > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Live properties" value={`${data.properties.approved} / ${data.properties.total}`} icon={Building2} />
            <StatCard label="Pending requests" value={data.bookings.pending} icon={Clock} tone="gold" />
            <StatCard label="Confirmed bookings" value={data.bookings.confirmed} icon={CalendarCheck} tone="sky" />
            <StatCard label="Estimated revenue" value={revenue.length ? revenue.map(([c, v]) => formatMoney(v, c)).join(" + ") : formatMoney(0)} icon={DollarSign} />
          </div>
          <p className="mt-2 text-xs text-muted">Estimated revenue = total of confirmed and completed bookings. It is not a record of payments received.</p>
          {data.cancellation_requests > 0 && <Alert tone="warning" className="mt-5"><AlertTriangle className="mr-1 inline h-4 w-4" /> {data.cancellation_requests} guest cancellation request(s) need your attention. <Link to="/owner/bookings?cancellation_requested=true" className="font-semibold underline">Review</Link></Alert>}
          {data.properties.pending > 0 && <Alert tone="info" className="mt-3">{data.properties.pending} property listing(s) are waiting for admin approval.</Alert>}

          <h2 className="mb-4 mt-10 text-xl font-semibold">Requests waiting for your reply</h2>
          {data.pending_requests.length ? (
            <div className="space-y-3">{data.pending_requests.map((b) => <BookingRow key={b.id} booking={b} showGuest actions={<Link to={`/owner/bookings?ref=${b.reference}`} className="btn-primary py-1.5 text-xs">Respond</Link>} />)}</div>
          ) : <p className="text-sm text-muted">No pending requests. 🎉</p>}

          <h2 className="mb-4 mt-10 text-xl font-semibold">Upcoming arrivals</h2>
          {data.upcoming_arrivals.length ? (
            <div className="space-y-3">{data.upcoming_arrivals.map((b) => <BookingRow key={b.id} booking={b} showGuest />)}</div>
          ) : <p className="text-sm text-muted">No confirmed arrivals coming up.</p>}
        </>
      )}
    </>
  );
}
