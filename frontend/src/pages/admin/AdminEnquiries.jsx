import { useState } from "react";
import { Inbox, Mail } from "lucide-react";
import { EmptyState, ErrorState, PageLoader, Pagination, StatusBadge } from "../../components/ui";
import { PageTitle } from "../../layouts/DashboardLayout";
import useFetch from "../../hooks/useFetch";
import { adminApi } from "../../services";
import { formatDate } from "../../utils/format";

export default function AdminEnquiries() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch(() => adminApi.enquiries({ status: status || undefined, page }), [status, page]);
  const update = async (id, body) => { await adminApi.updateEnquiry(id, body); reload(); };
  return (
    <>
      <PageTitle title="Enquiries" subtitle="Messages from the contact form and property enquiry buttons." />
      <div className="mb-4 flex gap-2">{[["", "All"], ["new", "New"], ["in_progress", "In progress"], ["resolved", "Resolved"]].map(([v, l]) => <button key={v} className={`chip ${status === v ? "chip-active" : ""}`} onClick={() => { setStatus(v); setPage(1); }}>{l}</button>)}</div>
      {loading ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : data.results.length ? (
        <>
          <div className="space-y-3">
            {data.results.map((e) => (
              <article key={e.id} className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2"><StatusBadge status={e.status} /><p className="font-semibold">{e.subject}</p></div>
                  <span className="text-xs text-muted">{formatDate(e.created_at)}</span>
                </div>
                <p className="mt-1 text-sm text-muted">{e.name} · {e.email}{e.phone && ` · ${e.phone}`}{e.property_name && ` · about ${e.property_name}`}</p>
                <p className="mt-2 whitespace-pre-line text-sm">{e.message}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <a className="btn-primary py-1.5 text-xs" href={`mailto:${e.email}?subject=${encodeURIComponent(`Re: ${e.subject}`)}`}><Mail className="h-3.5 w-3.5" /> Reply by email</a>
                  <label className="sr-only" htmlFor={`st-${e.id}`}>Status</label>
                  <select id={`st-${e.id}`} className="input w-auto py-1.5 text-xs" value={e.status} onChange={(ev) => update(e.id, { status: ev.target.value })}>
                    <option value="new">New</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option>
                  </select>
                </div>
              </article>
            ))}
          </div>
          <Pagination page={page} count={data.count} onChange={setPage} />
        </>
      ) : <EmptyState icon={Inbox} title="No enquiries" />}
    </>
  );
}
