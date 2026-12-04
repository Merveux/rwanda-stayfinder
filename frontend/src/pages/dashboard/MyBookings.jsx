import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarX } from "lucide-react";
import BookingRow from "../../components/BookingRow";
import { EmptyState, ErrorState, PageLoader, Pagination } from "../../components/ui";
import { PageTitle } from "../../layouts/DashboardLayout";
import useFetch from "../../hooks/useFetch";
import { bookingApi } from "../../services";

const TABS = [["", "All"], ["pending", "Pending"], ["confirmed", "Confirmed"], ["completed", "Completed"], ["cancelled", "Cancelled"], ["rejected", "Declined"]];

export default function MyBookings() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch(() => bookingApi.list({ status: status || undefined, page }), [status, page]);
  return (
    <>
      <PageTitle title="My bookings" subtitle="Track requests and confirmed stays." />
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1" role="tablist">
        {TABS.map(([v, l]) => (
          <button key={v} role="tab" aria-selected={status === v} className={`chip shrink-0 ${status === v ? "chip-active" : ""}`} onClick={() => { setStatus(v); setPage(1); }}>{l}</button>
        ))}
      </div>
      {loading ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : data.results.length ? (
        <>
          <div className="space-y-3">
            {data.results.map((b) => (
              <BookingRow key={b.id} booking={b} to={`/dashboard/bookings/${b.id}`}
                actions={<Link to={`/dashboard/bookings/${b.id}`} className="btn-outline py-1.5 text-xs">Details</Link>} />
            ))}
          </div>
          <Pagination page={page} count={data.count} onChange={setPage} />
        </>
      ) : (
        <EmptyState icon={CalendarX} title="No bookings here" message="Bookings you make will appear in this list."
          action={<Link to="/search" className="btn-primary">Find accommodation</Link>} />
      )}
    </>
  );
}
