import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Building2, Check, X } from "lucide-react";
import { ConfirmDialog } from "../../components/Modal";
import { Alert, EmptyState, ErrorState, ImageWithFallback, PageLoader, Pagination, StatusBadge } from "../../components/ui";
import { PageTitle } from "../../layouts/DashboardLayout";
import useFetch from "../../hooks/useFetch";
import { adminApi } from "../../services";
import { apiErrorMessage } from "../../utils/errors";
import { formatDate, typeLabel } from "../../utils/format";

const TABS = [["pending", "Pending approval"], ["approved", "Approved"], ["rejected", "Rejected"], ["draft", "Drafts"], ["suspended", "Suspended"], ["", "All"]];

export default function AdminProperties() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "pending";
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [rejecting, setRejecting] = useState(null);
  const [msg, setMsg] = useState(null);
  const { data, loading, error, reload } = useFetch(() => adminApi.properties({ status: status || undefined, q: q || undefined, page }), [status, q, page]);

  const act = async (fn, text) => { try { await fn(); setMsg({ tone: "success", text }); reload(); } catch (e) { setMsg({ tone: "error", text: apiErrorMessage(e) }); } };

  return (
    <>
      <PageTitle title="Properties" subtitle="Approve listings before they become public." />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {TABS.map(([v, l]) => <button key={v} className={`chip shrink-0 ${status === v ? "chip-active" : ""}`} onClick={() => { setParams({ status: v }); setPage(1); }}>{l}</button>)}
        </div>
        <input type="search" className="input sm:w-64" placeholder="Search name or owner email" aria-label="Search properties" onKeyDown={(e) => e.key === "Enter" && (setQ(e.currentTarget.value), setPage(1))} />
      </div>
      {msg && <Alert tone={msg.tone} className="mb-4">{msg.text}</Alert>}
      {loading ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : data.results.length ? (
        <>
          <div className="space-y-3">
            {data.results.map((p) => (
              <article key={p.id} className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                <ImageWithFallback src={p.cover_image} alt={p.name} className="h-24 w-full rounded-xl sm:h-20 sm:w-28" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><StatusBadge status={p.status} />{p.is_featured && <span className="text-xs font-semibold text-gold-600">Featured</span>}{p.is_sample_data && <span className="text-xs text-muted">Demo</span>}</div>
                  <h3 className="mt-1 truncate font-sans text-base font-semibold">{p.name}</h3>
                  <p className="text-sm text-muted">{typeLabel(p.property_type)} · {p.destination?.name} · added {formatDate(p.created_at)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to={`/admin/properties/${p.id}`} className="btn-outline py-1.5 text-xs">Review</Link>
                  {p.status !== "approved" && <button className="btn-primary py-1.5 text-xs" onClick={() => act(() => adminApi.approve(p.id), `${p.name} approved.`)}><Check className="h-3.5 w-3.5" /> Approve</button>}
                  {p.status === "pending" && <button className="btn-outline py-1.5 text-xs text-red-700" onClick={() => setRejecting(p)}><X className="h-3.5 w-3.5" /> Reject</button>}
                </div>
              </article>
            ))}
          </div>
          <Pagination page={page} count={data.count} onChange={setPage} />
        </>
      ) : <EmptyState icon={Building2} title="Nothing here" message={status === "pending" ? "No listings are waiting for approval." : "No properties in this list."} />}
      <ConfirmDialog open={!!rejecting} onClose={() => setRejecting(null)} danger title={`Reject ${rejecting?.name}?`}
        message="The owner will see your reason and can update and resubmit the listing." withInput inputRequired inputLabel="Reason"
        confirmLabel="Reject" onConfirm={(reason) => act(() => adminApi.reject(rejecting.id, reason), "Listing rejected.")} />
    </>
  );
}
