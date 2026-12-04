import { useNavigate } from "react-router-dom";
import { BellOff, CheckCheck } from "lucide-react";
import { EmptyState, ErrorState, PageLoader, Pagination } from "../../components/ui";
import { PageTitle } from "../../layouts/DashboardLayout";
import useFetch from "../../hooks/useFetch";
import { customerApi } from "../../services";
import { formatDate } from "../../utils/format";
import { useState } from "react";

export default function Notifications() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch(() => customerApi.notifications({ page }), [page]);

  const open = async (n) => {
    if (!n.is_read) await customerApi.markRead(n.id).catch(() => {});
    if (n.link) navigate(n.link); else reload();
  };

  return (
    <>
      <PageTitle title="Notifications"
        action={<button className="btn-outline py-2" onClick={async () => { await customerApi.markAllRead(); reload(); }}><CheckCheck className="h-4 w-4" /> Mark all read</button>} />
      {loading ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : data.results.length ? (
        <>
          <ul className="card divide-y divide-line">
            {data.results.map((n) => (
              <li key={n.id}>
                <button onClick={() => open(n)} className={`flex w-full gap-4 p-4 text-left transition hover:bg-cream ${n.is_read ? "" : "bg-gold-50/60"}`}>
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${n.is_read ? "bg-transparent" : "bg-gold"}`} aria-hidden="true" />
                  <span className="flex-1">
                    <span className="block font-semibold">{n.title}</span>
                    <span className="block text-sm text-ink/75">{n.message}</span>
                    <span className="mt-1 block text-xs text-muted">{formatDate(n.created_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Pagination page={page} count={data.count} onChange={setPage} />
        </>
      ) : <EmptyState icon={BellOff} title="No notifications" message="Updates about your bookings will appear here." />}
    </>
  );
}
