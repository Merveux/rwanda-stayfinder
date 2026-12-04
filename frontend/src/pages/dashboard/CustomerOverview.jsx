import { Link } from "react-router-dom";
import { Bell, CalendarCheck, Clock, Heart, Search } from "lucide-react";
import BookingRow from "../../components/BookingRow";
import { EmptyState, ErrorState, PageLoader, StatCard } from "../../components/ui";
import { PageTitle } from "../../layouts/DashboardLayout";
import { useAuth } from "../../context/AuthContext";
import useFetch from "../../hooks/useFetch";
import { customerApi } from "../../services";

export default function CustomerOverview() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(() => customerApi.dashboard(), []);
  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const c = data.counts;
  return (
    <>
      <PageTitle title={`Hello, ${user.full_name.split(" ")[0]}`} subtitle="Here's an overview of your trips." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pending requests" value={c.pending} icon={Clock} tone="gold" />
        <StatCard label="Confirmed bookings" value={c.confirmed} icon={CalendarCheck} />
        <StatCard label="Saved properties" value={data.saved_properties} icon={Heart} tone="red" />
        <StatCard label="Unread notifications" value={data.unread_notifications} icon={Bell} tone="sky" />
      </div>
      <h2 className="mb-4 mt-10 text-xl font-semibold">Upcoming stays</h2>
      {data.upcoming.length ? (
        <div className="space-y-3">{data.upcoming.map((b) => <BookingRow key={b.id} booking={b} to={`/dashboard/bookings/${b.id}`} />)}</div>
      ) : (
        <EmptyState icon={Search} title="No upcoming stays" message="Find a place to stay and send your first booking request."
          action={<Link to="/search" className="btn-primary">Find accommodation</Link>} />
      )}
    </>
  );
}
