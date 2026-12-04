import { Link } from "react-router-dom";
import { Heart, MapPin, Zap } from "lucide-react";
import { DemoBadge, ImageWithFallback, RatingBadge } from "./ui";
import { useCurrency } from "../context/CurrencyContext";
import { useWishlist } from "../context/WishlistContext";
import { propertyUrl, typeLabel } from "../utils/format";

export default function PropertyCard({ property: p, query = "" }) {
  const { format } = useCurrency();
  const { ids, toggle } = useWishlist();
  const saved = ids.has(p.id);
  const href = `${propertyUrl(p)}${query ? `?${query}` : ""}`;
  return (
    <article className="card group flex flex-col overflow-hidden transition duration-300 hover:-translate-y-0.5 hover:shadow-xl fade-in">
      <div className="relative aspect-[4/3] overflow-hidden">
        <Link to={href} tabIndex={-1} aria-hidden="true">
          <ImageWithFallback src={p.cover_image} alt={p.name} label={p.name}
            className="h-full w-full transition duration-500 group-hover:scale-105" />
        </Link>
        <button onClick={() => toggle(p.id)} aria-pressed={saved} aria-label={saved ? `Remove ${p.name} from saved` : `Save ${p.name}`}
          className="absolute right-3 top-3 rounded-full bg-white/90 p-2 shadow transition hover:scale-110">
          <Heart className={`h-4 w-4 ${saved ? "fill-red-600 text-red-600" : "text-ink"}`} />
        </button>
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-forest">{p.category || typeLabel(p.property_type)}</span>
          {p.instant_booking && <span className="inline-flex items-center gap-1 rounded-full bg-forest px-2.5 py-0.5 text-[11px] font-semibold text-white"><Zap className="h-3 w-3" /> Instant</span>}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-semibold leading-snug"><Link to={href} className="hover:text-forest-600">{p.name}</Link></h3>
          <RatingBadge rating={p.avg_rating} />
        </div>
        <p className="mt-1 flex items-center gap-1 text-sm text-muted"><MapPin className="h-3.5 w-3.5" /> {p.destination?.name} · {typeLabel(p.property_type)}</p>
        <p className="mt-3 line-clamp-2 text-sm text-ink/75">{p.short_description}</p>
        {p.is_sample_data && <DemoBadge className="mt-3 self-start" />}
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <div>
            {p.min_price != null ? (
              <>
                <span className="text-xs text-muted">From</span>
                <p className="text-xl font-semibold text-forest">{format(p.min_price, p.currency)}<span className="text-sm font-normal text-muted"> / night</span></p>
                <span className="text-[11px] text-muted">Prices in {p.currency}</span>
              </>
            ) : <span className="text-sm text-muted">Price on request</span>}
          </div>
          <Link to={href} className="btn-outline py-2">View Details</Link>
        </div>
      </div>
    </article>
  );
}

export function PropertyCardSkeleton() {
  return (
    <div className="card overflow-hidden" aria-hidden="true">
      <div className="aspect-[4/3] animate-pulse bg-line/60" />
      <div className="space-y-3 p-5">
        <div className="h-5 w-3/4 animate-pulse rounded bg-line/60" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-line/60" />
        <div className="h-4 w-full animate-pulse rounded bg-line/60" />
      </div>
    </div>
  );
}
