import { Link } from "react-router-dom";
import { Building2, CalendarCheck, CalendarX, Clock, DollarSign, Hourglass, Inbox, UserCheck, Users } from "lucide-react";
import BookingRow from "../../components/BookingRow";
import { ErrorState, PageLoader, StatCard } from "../../components/ui";
import { PageTitle } from "../../layouts/DashboardLayout";
import useFetch from "../../hooks/useFetch";
import { adminApi } from "../../services";
import { formatMoney } from "../../utils/format";

export default function AdminOverview() {
  const { data, loading, error, reload } = useFetch(() => adminApi.dashboard(), []);
  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const rev = Object.entries(data.estimated_revenue);
  return (
    <>
      <PageTitle title="Platform overview" subtitle={<>Full data management is also available in <a href={`${(import.meta.env.VITE_API_URL || "http://localhost:8000/api").replace(/\/api\/?$/, "")}/django-admin/`} className="text-forest underline" target="_blank" rel="noreferrer">Django Admin</a>.</>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Customers" value={data.customers} icon={Users} />
        <StatCard label="Accommodation providers" value={data.owners} icon={UserCheck} tone="sky" />
        <StatCard label="Properties (live / total)" value={`${data.approved_properties} / ${data.properties}`} icon={Building2} />
        <StatCard label="Pending approvals" value={data.pending_properties} icon={Hourglass} tone="gold" />
        <StatCard label="Total bookings" value={data.bookings.total} icon={CalendarCheck} tone="sky" />
        <StatCard label="Pending bookings" value={data.bookings.pending} icon={Clock} tone="gold" />
        <StatCard label="Confirmed bookings" value={data.bookings.confirmed} icon={CalendarCheck} />
        <StatCard label="Cancelled bookings" value={data.bookings.cancelled} icon={CalendarX} tone="red" />
        <StatCard label="Estimated booking revenue" value={rev.length ? rev.map(([c, v]) => formatMoney(v, c)).join(" + ") : formatMoney(0)} icon={DollarSign} />
      </div>
      <p className="mt-2 text-xs text-muted">Estimated revenue sums confirmed and completed bookings (all demo bookings included). It is not cash received.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        {data.pending_properties > 0 && <Link to="/admin/properties?status=pending" className="btn-gold"><Hourglass className="h-4 w-4" /> Review {data.pending_properties} pending listing(s)</Link>}
        {data.open_enquiries > 0 && <Link to="/admin/enquiries" className="btn-outline"><Inbox className="h-4 w-4" /> {data.open_enquiries} open enquiries</Link>}
      </div>
      <h2 className="mb-4 mt-10 text-xl font-semibold">Recent bookings</h2>
      <div className="space-y-3">{data.recent_bookings.map((b) => <BookingRow key={b.id} booking={b} showGuest />)}</div>
    </>
  );
}
