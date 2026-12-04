import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Inbox } from "lucide-react";
import BookingRow from "../../components/BookingRow";
import { ConfirmDialog } from "../../components/Modal";
import { Alert, EmptyState, ErrorState, PageLoader, Pagination } from "../../components/ui";
import { PageTitle } from "../../layouts/DashboardLayout";
import useFetch from "../../hooks/useFetch";
import { adminApi, ownerApi } from "../../services";
import { apiErrorMessage } from "../../utils/errors";
import { todayISO } from "../../utils/format";

const TABS = [["", "All"], ["pending", "Pending"], ["confirmed", "Confirmed"], ["completed", "Completed"], ["cancelled", "Cancelled"], ["rejected", "Rejected"]];

const ACTIONS = {
  confirm: { title: "Confirm this booking?", message: "The guest will be notified that their stay is confirmed. Availability is re-checked first.", label: "Confirm", status: "confirmed" },
  reject: { title: "Decline this request?", message: "Let the guest know why, or suggest other dates.", label: "Decline", danger: true, input: true, status: "rejected" },
  cancel: { title: "Cancel this booking?", message: "Use this to approve a guest's cancellation request or if you must cancel. The guest will be notified.", label: "Cancel booking", danger: true, input: true, status: "cancelled" },
  complete: { title: "Mark as completed?", message: "Do this after the guest has checked out. They will be invited to leave a review.", label: "Mark completed", status: "completed" },
};

/** Shared by owners (their properties) and admins (all bookings). */
export function BookingsManager({ admin = false }) {
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState(null); // { booking, action }
  const [msg, setMsg] = useState(null);
  const status = params.get("status") || "";
  const ref = params.get("ref") || "";
  const q = params.get("q") || "";
  const cancellation = params.get("cancellation_requested") || "";
  const query = { status: status || undefined, ref: ref || undefined, q: q || undefined, cancellation_requested: cancellation || undefined, page };
  const { data, loading, error, reload } = useFetch(() => (admin ? adminApi.bookings(query) : ownerApi.bookings(query)), [JSON.stringify(query)]);

  const setParam = (k, v) => { const n = new URLSearchParams(params); v ? n.set(k, v) : n.delete(k); if (k !== "ref") n.delete("ref"); setParams(n); setPage(1); };
  const run = async (message) => {
    const { booking, action } = pending;
    try {
      admin ? await adminApi.bookingStatus(booking.id, ACTIONS[action].status, message) : await ownerApi.bookingAction(booking.id, action, message);
      setMsg({ tone: "success", text: `Booking ${booking.reference} updated.` });
      reload();
    } catch (e) { setMsg({ tone: "error", text: apiErrorMessage(e) }); }
  };

  const actionsFor = (b) => {
    const btn = (action, cls = "btn-outline") => <button key={action} className={`${cls} py-1.5 text-xs`} onClick={() => setPending({ booking: b, action })}>{ACTIONS[action].label}</button>;
    if (b.status === "pending") return <div className="flex gap-2">{btn("confirm", "btn-primary")}{btn("reject")}</div>;
    if (b.status === "confirmed") return <div className="flex flex-wrap gap-2">{b.cancellation_requested && btn("cancel", "btn-danger")}{!b.cancellation_requested && btn("cancel")}{b.check_out <= todayISO() && btn("complete", "btn-primary")}</div>;
    return null;
  };

  const cfg = pending && ACTIONS[pending.action];
  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {TABS.map(([v, l]) => <button key={v} className={`chip shrink-0 ${status === v ? "chip-active" : ""}`} onClick={() => setParam("status", v)}>{l}</button>)}
          <button className={`chip shrink-0 ${cancellation ? "chip-active" : ""}`} onClick={() => setParam("cancellation_requested", cancellation ? "" : "true")}>Cancellation requests</button>
        </div>
        {admin && <input type="search" placeholder="Search reference, guest…" className="input sm:w-64" defaultValue={q} onKeyDown={(e) => e.key === "Enter" && setParam("q", e.currentTarget.value)} aria-label="Search bookings" />}
      </div>
      {ref && <Alert tone="info" className="mb-4">Showing booking {ref}. <button className="font-semibold underline" onClick={() => setParam("ref", "")}>Show all</button></Alert>}
      {msg && <Alert tone={msg.tone} className="mb-4">{msg.text}</Alert>}
      {loading ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : data.results.length ? (
        <>
          <div className="space-y-3">
            {data.results.map((b) => (
              <div key={b.id}>
                <BookingRow booking={b} showGuest actions={actionsFor(b)} />
                {(b.special_requests || b.cancellation_reason) && (
                  <p className="mx-4 -mt-1 rounded-b-xl bg-cream px-4 py-2 text-xs text-ink/80">
                    {b.special_requests && <><strong>Requests:</strong> {b.special_requests} </>}
                    {b.cancellation_reason && <><strong>Cancellation reason:</strong> {b.cancellation_reason}</>}
                  </p>
                )}
              </div>
            ))}
          </div>
          <Pagination page={page} count={data.count} onChange={setPage} />
        </>
      ) : <EmptyState icon={Inbox} title="No bookings found" message="Booking requests for your properties will appear here." />}
      <ConfirmDialog open={!!pending} onClose={() => setPending(null)} onConfirm={run} title={cfg?.title} message={cfg?.message}
        confirmLabel={cfg?.label} danger={cfg?.danger} withInput inputLabel={cfg?.input ? "Message to the guest" : "Message to the guest (optional)"} />
    </>
  );
}

export default function OwnerBookings() {
  return (
    <>
      <PageTitle title="Booking requests & reservations" subtitle="Confirm or decline requests. Overlapping confirmations are blocked automatically." />
      <BookingsManager />
    </>
  );
}
