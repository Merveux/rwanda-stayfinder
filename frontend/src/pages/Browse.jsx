import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SearchX, SlidersHorizontal, X } from "lucide-react";
import SearchBar from "../components/SearchBar";
import PropertyCard, { PropertyCardSkeleton } from "../components/PropertyCard";
import AmenityIcon, { FILTER_AMENITIES } from "../components/AmenityIcon";
import { EmptyState, ErrorState, Pagination } from "../components/ui";
import useFetch from "../hooks/useFetch";
import { catalogApi, propertyApi } from "../services";
import { PROPERTY_TYPES, typeLabel } from "../utils/format";

const SORTS = [
  ["recommended", "Recommended"], ["price_asc", "Lowest price"], ["price_desc", "Highest price"],
  ["rating", "Highest verified rating"], ["newest", "Most recently added"],
];
const TITLES = { hotel: "Hotels in Rwanda", lodge: "Lodges in Rwanda", apartment: "Apartments in Rwanda", resort: "Resorts in Rwanda", guesthouse: "Guesthouses in Rwanda", holiday_home: "Holiday homes in Rwanda" };

function Filters({ params, update, categories }) {
  const amenities = (params.get("amenities") || "").split(",").filter(Boolean);
  const [minP, setMinP] = useState(params.get("min_price") || "");
  const [maxP, setMaxP] = useState(params.get("max_price") || "");
  useEffect(() => { setMinP(params.get("min_price") || ""); setMaxP(params.get("max_price") || ""); }, [params]);

  const toggleAmenity = (code) => {
    const next = amenities.includes(code) ? amenities.filter((a) => a !== code) : [...amenities, code];
    update({ amenities: next.join(",") });
  };
  return (
    <div className="space-y-7">
      <div>
        <h3 className="mb-3 font-sans text-sm font-semibold">Property type</h3>
        <div className="flex flex-wrap gap-2">
          <button className={`chip ${!params.get("type") ? "chip-active" : ""}`} onClick={() => update({ type: "" })}>All</button>
          {PROPERTY_TYPES.map((t) => (
            <button key={t.value} className={`chip ${params.get("type") === t.value ? "chip-active" : ""}`} onClick={() => update({ type: t.value })}>{t.label}</button>
          ))}
        </div>
      </div>
      {categories?.length > 0 && (
        <div>
          <label htmlFor="f-cat" className="mb-3 block font-sans text-sm font-semibold">Category</label>
          <select id="f-cat" className="input" value={params.get("category") || ""} onChange={(e) => update({ category: e.target.value })}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); update({ min_price: minP, max_price: maxP }); }}>
        <h3 className="mb-3 font-sans text-sm font-semibold">Price per night (USD)</h3>
        <div className="flex items-center gap-2">
          <input aria-label="Minimum price" type="number" min="0" placeholder="Min" className="input" value={minP} onChange={(e) => setMinP(e.target.value)} />
          <span className="text-muted">–</span>
          <input aria-label="Maximum price" type="number" min="0" placeholder="Max" className="input" value={maxP} onChange={(e) => setMaxP(e.target.value)} />
        </div>
        <button className="btn-outline mt-3 w-full py-2">Apply price</button>
      </form>
      <fieldset>
        <legend className="mb-3 font-sans text-sm font-semibold">Facilities</legend>
        <div className="space-y-2">
          {FILTER_AMENITIES.map(([code, label]) => (
            <label key={code} className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[#174B3B]" checked={amenities.includes(code)} onChange={() => toggleAmenity(code)} />
              <AmenityIcon code={code} className="h-4 w-4 text-forest" /> {label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex cursor-pointer items-center gap-2.5 text-sm">
        <input type="checkbox" className="h-4 w-4 accent-[#174B3B]" checked={params.get("instant") === "1"} onChange={(e) => update({ instant: e.target.checked ? "1" : "" })} />
        Instant booking only
      </label>
    </div>
  );
}

export default function Browse({ fixedType }) {
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const { data: categories } = useFetch(() => catalogApi.categories(), []);

  const query = useMemo(() => {
    const q = Object.fromEntries(params.entries());
    if (fixedType && !q.type) q.type = fixedType;
    return q;
  }, [params, fixedType]);
  const page = Number(query.page || 1);

  const { data, loading, error, reload } = useFetch(() => propertyApi.search(query), [JSON.stringify(query)]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v === "" || v == null ? next.delete(k) : next.set(k, v)));
    if (!("page" in changes)) next.delete("page");
    setParams(next);
  };
  const bookingQuery = ["check_in", "check_out", "guests", "rooms"].filter((k) => params.get(k)).map((k) => `${k}=${params.get(k)}`).join("&");
  const activeCount = ["category", "min_price", "max_price", "amenities", "instant"].filter((k) => params.get(k)).length;
  const title = query.type ? TITLES[query.type] || `${typeLabel(query.type)}s` : query.destination ? "Stays matching your search" : "All accommodation in Rwanda";

  return (
    <div className="container-x py-8">
      <SearchBar key={params.toString()} variant="compact" initial={query}
        onSearch={(p) => {
          const next = new URLSearchParams(params);
          ["destination", "check_in", "check_out", "guests", "rooms", "type", "page"].forEach((k) => next.delete(k));
          Object.entries(p).forEach(([k, v]) => next.set(k, v));
          setParams(next);
        }} />

      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold">{title}</h1>
          <p className="mt-1 text-sm text-muted" aria-live="polite">
            {loading ? "Searching…" : `${data?.count ?? 0} ${data?.count === 1 ? "property" : "properties"} found`}
            {query.check_in && query.check_out && " with rooms available for your dates"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-outline lg:hidden" onClick={() => setShowFilters(true)}>
            <SlidersHorizontal className="h-4 w-4" /> Filters {activeCount > 0 && `(${activeCount})`}
          </button>
          <label htmlFor="sort" className="sr-only">Sort by</label>
          <select id="sort" className="input w-auto" value={query.sort || "recommended"} onChange={(e) => update({ sort: e.target.value })}>
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[270px_1fr]">
        <aside className="hidden lg:block">
          <div className="card sticky top-28 p-5">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-sans text-base font-semibold">Filters</h2>
              {activeCount > 0 && <button className="text-xs font-semibold text-forest underline" onClick={() => update({ category: "", min_price: "", max_price: "", amenities: "", instant: "" })}>Clear all</button>}
            </div>
            <Filters params={params} update={update} categories={categories} />
          </div>
        </aside>

        {showFilters && (
          <div className="fixed inset-0 z-50 bg-ink/50 lg:hidden" onClick={() => setShowFilters(false)}>
            <div className="absolute inset-y-0 right-0 w-[88%] max-w-sm overflow-y-auto bg-white p-5 fade-in" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Filters">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="font-sans text-lg font-semibold">Filters</h2>
                <button onClick={() => setShowFilters(false)} aria-label="Close filters"><X className="h-5 w-5" /></button>
              </div>
              <Filters params={params} update={update} categories={categories} />
              <button className="btn-primary mt-6 w-full" onClick={() => setShowFilters(false)}>Show results</button>
            </div>
          </div>
        )}

        <div>
          {error ? <ErrorState message={error} onRetry={reload} /> : loading ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <PropertyCardSkeleton key={i} />)}</div>
          ) : data?.results?.length ? (
            <>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {data.results.map((p) => <PropertyCard key={p.id} property={p} query={bookingQuery} />)}
              </div>
              <Pagination page={page} count={data.count} pageSize={12} onChange={(n) => { update({ page: String(n) }); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
            </>
          ) : (
            <EmptyState icon={SearchX} title="No properties match your search"
              message="Try different dates, fewer filters, or another destination."
              action={<button className="btn-primary" onClick={() => setParams(new URLSearchParams())}>Clear search</button>} />
          )}
        </div>
      </div>
    </div>
  );
}
