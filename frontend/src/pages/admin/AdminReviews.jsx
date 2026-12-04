import { useState } from "react";
import { Star } from "lucide-react";
import { EmptyState, ErrorState, PageLoader, Pagination } from "../../components/ui";
import { PageTitle } from "../../layouts/DashboardLayout";
import useFetch from "../../hooks/useFetch";
import { adminApi } from "../../services";
import { formatDate } from "../../utils/format";

export default function AdminReviews() {
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch(() => adminApi.reviews({ page }), [page]);
  return (
    <>
      <PageTitle title="Reviews" subtitle="All reviews come from completed stays. Hide any that break the content policy." />
      {loading ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : data.results.length ? (
        <>
          <div className="space-y-3">
            {data.results.map((r) => (
              <article key={r.id} className={`card p-5 ${r.is_published ? "" : "opacity-60"}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{r.property_name}</p>
                  <div className="flex">{Array.from({ length: r.rating }).map((_, i) => <Star key={i} className="h-4 w-4 fill-gold text-gold" />)}</div>
                </div>
                <p className="mt-1 font-medium">{r.title}</p>
                <p className="text-sm text-ink/80">{r.comment}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                  <span>{r.author_name} · {formatDate(r.created_at)}</span>
                  <button className="btn-outline py-1 text-xs" onClick={async () => { await adminApi.updateReview(r.id, { is_published: !r.is_published }); reload(); }}>{r.is_published ? "Hide" : "Publish"}</button>
                </div>
              </article>
            ))}
          </div>
          <Pagination page={page} count={data.count} onChange={setPage} />
        </>
      ) : <EmptyState icon={Star} title="No reviews yet" message="Reviews appear after guests complete their stays." />}
    </>
  );
}
