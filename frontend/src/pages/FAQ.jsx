import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { EmptyState, ErrorState, PageLoader } from "../components/ui";
import useFetch from "../hooks/useFetch";
import { catalogApi } from "../services";

export default function FAQ() {
  // FAQ items are editable by admins (Catalogue & content → FAQ) and stored in the database.
  const { data, loading, error, reload } = useFetch(() => catalogApi.content("faq"), []);
  const items = data?.data?.items || [];
  return (
    <div className="container-x max-w-3xl py-12">
      <p className="eyebrow">Help centre</p>
      <h1 className="mt-2 text-4xl font-semibold sm:text-5xl">Frequently Asked Questions</h1>
      <div className="mt-10">
        {loading ? <PageLoader /> : error ? (
          error.includes("Not found") ? <EmptyState title="No FAQs yet" message="Our team is preparing answers to common questions." /> : <ErrorState message={error} onRetry={reload} />
        ) : (
          <div className="space-y-3">
            {items.map((it, i) => (
              <details key={i} className="card group p-5 [&_summary::-webkit-details-marker]:hidden" open={i === 0}>
                <summary className="flex cursor-pointer items-center justify-between gap-4 font-semibold">
                  {it.q}<ChevronDown className="h-5 w-5 shrink-0 transition group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-ink/80">{it.a}</p>
              </details>
            ))}
          </div>
        )}
      </div>
      <p className="mt-10 text-sm text-muted">Still have a question? <Link to="/contact" className="font-semibold text-forest underline">Contact us</Link>.</p>
    </div>
  );
}
