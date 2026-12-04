import { Link } from "react-router-dom";
import { Building2, Eye, Pencil, Plus } from "lucide-react";
import { EmptyState, ErrorState, ImageWithFallback, PageLoader, StatusBadge } from "../../components/ui";
import { PageTitle } from "../../layouts/DashboardLayout";
import useFetch from "../../hooks/useFetch";
import { ownerApi } from "../../services";
import { formatMoney, propertyUrl, typeLabel } from "../../utils/format";

export default function OwnerProperties() {
  const { data, loading, error, reload } = useFetch(() => ownerApi.properties(), []);
  return (
    <>
      <PageTitle title="My properties" subtitle="Only approved listings are visible to travellers."
        action={<Link to="/owner/properties/new" className="btn-gold"><Plus className="h-4 w-4" /> Add property</Link>} />
      {loading ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : data.results.length ? (
        <div className="space-y-3">
          {data.results.map((p) => (
            <article key={p.id} className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
              <ImageWithFallback src={p.cover_image} alt={p.name} className="h-28 w-full rounded-xl sm:h-20 sm:w-28" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2"><StatusBadge status={p.status} />{p.instant_booking && <span className="text-xs font-semibold text-forest">Instant booking</span>}</div>
                <h3 className="mt-1 truncate font-sans text-base font-semibold">{p.name}</h3>
                <p className="text-sm text-muted">{typeLabel(p.property_type)} · {p.destination?.name} · from {p.min_price ? formatMoney(p.min_price, p.currency) : "—"}</p>
              </div>
              <div className="flex gap-2">
                <Link to={propertyUrl(p)} className="btn-outline py-2"><Eye className="h-4 w-4" /> View</Link>
                <Link to={`/owner/properties/${p.id}`} className="btn-primary py-2"><Pencil className="h-4 w-4" /> Manage</Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState icon={Building2} title="No properties yet" message="Add your hotel, lodge or apartment to start receiving booking requests."
          action={<Link to="/owner/properties/new" className="btn-primary">Add property</Link>} />
      )}
    </>
  );
}
