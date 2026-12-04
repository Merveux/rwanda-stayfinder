import { Link } from "react-router-dom";
import {
  ArrowRight, BadgeCheck, Building2, Compass, Globe2, Layers, MessageSquareText, Search, ShieldCheck, Star,
} from "lucide-react";
import SearchBar from "../components/SearchBar";
import PropertyCard, { PropertyCardSkeleton } from "../components/PropertyCard";
import { EmptyState, ErrorState, ImageWithFallback, SectionHeading } from "../components/ui";
import useFetch from "../hooks/useFetch";
import { catalogApi, propertyApi } from "../services";

const HERO_IMG = "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2000&q=80";

const WHY = [
  [Globe2, "Explore from abroad", "Plan every night of your trip from home, in English, with prices in USD."],
  [Compass, "Stays across Rwanda", "From Kigali hotels to lodges near Volcanoes, Nyungwe, Akagera and Lake Kivu."],
  [Layers, "Compare options", "Filter by price, facilities and location, then compare side by side."],
  [ShieldCheck, "Secure booking enquiries", "Your details are sent only to the property you choose, over encrypted connections."],
  [MessageSquareText, "Talk to the property", "Get confirmation and answers directly from the accommodation provider."],
];

const STEPS = [
  ["Search", "Choose where and when you want to stay."],
  ["Compare", "Look at photos, rooms, facilities and prices."],
  ["Select", "Pick the property and room that suit you."],
  ["Request", "Submit your booking request in a few minutes."],
  ["Confirm", "Receive confirmation from the property or our team."],
];

function Destinations() {
  const { data, loading, error, reload } = useFetch(() => catalogApi.destinations(), []);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const list = data || [];
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {(loading ? Array.from({ length: 8 }) : list).map((d, i) =>
        loading ? <div key={i} className="aspect-[4/5] animate-pulse rounded-2xl bg-line/60" /> : (
          <Link key={d.slug} to={`/search?destination=${d.slug}`}
            className={`group relative overflow-hidden rounded-2xl ${i === 0 ? "md:col-span-2 md:row-span-2" : ""}`}>
            <ImageWithFallback src={d.cover_image} alt={d.name} label={d.name}
              className={`h-full w-full transition duration-700 group-hover:scale-105 ${i === 0 ? "aspect-[4/5] md:aspect-auto" : "aspect-[4/5]"}`} />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-4 text-white">
              <h3 className={`font-semibold ${i === 0 ? "text-3xl" : "text-xl"}`}>{d.name}</h3>
              <p className="mt-0.5 line-clamp-1 text-sm text-white/80">{d.tagline}</p>
              <p className="mt-1 text-xs text-gold">{d.property_count} {d.property_count === 1 ? "stay" : "stays"}</p>
            </div>
          </Link>
        )
      )}
    </div>
  );
}

function Featured() {
  const { data, loading, error, reload } = useFetch(() => propertyApi.search({ featured: 1, page_size: 6 }), []);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading) return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <PropertyCardSkeleton key={i} />)}</div>;
  if (!data?.results?.length) return <EmptyState icon={Building2} title="No featured stays yet" message="Featured properties will appear here once they are approved." />;
  return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{data.results.map((p) => <PropertyCard key={p.id} property={p} />)}</div>;
}

function Categories() {
  const { data } = useFetch(() => catalogApi.categories(), []);
  if (!data?.length) return null;
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {data.map((c) => (
        <Link key={c.slug} to={`/search?category=${c.slug}`} className="card group flex items-center gap-3 overflow-hidden p-3 transition hover:border-forest">
          <ImageWithFallback src={c.image_url} alt="" className="h-16 w-16 shrink-0 rounded-xl" />
          <div className="min-w-0">
            <h3 className="font-sans text-sm font-semibold text-ink group-hover:text-forest">{c.name}</h3>
            <p className="truncate text-xs text-muted">{c.property_count} listed</p>
          </div>
        </Link>
      ))}
    </div>
  );
}

function Testimonials() {
  // Only real, verified reviews from completed stays. Section is hidden until there are some.
  const { data } = useFetch(() => propertyApi.recentReviews(), []);
  if (!data?.length) return null;
  return (
    <section className="container-x mt-24">
      <SectionHeading eyebrow="Verified guests" title="What travellers say" center />
      <div className="grid gap-6 md:grid-cols-3">
        {data.slice(0, 3).map((r) => (
          <figure key={r.id} className="card p-6">
            <div className="flex gap-0.5">{Array.from({ length: r.rating }).map((_, i) => <Star key={i} className="h-4 w-4 fill-gold text-gold" />)}</div>
            <blockquote className="mt-3 text-sm text-ink/80">“{r.comment}”</blockquote>
            <figcaption className="mt-4 text-sm"><span className="font-semibold">{r.author_name}</span>{r.author_country && `, ${r.author_country}`}
              <span className="block text-xs text-muted">Stayed at {r.property_name} · {r.stay_month}</span></figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <section className="relative isolate overflow-hidden">
        <img src={HERO_IMG} alt="Green volcanic hills in northern Rwanda" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-ink/70 via-forest/55 to-cream" />
        <div className="container-x pb-16 pt-20 sm:pt-28 lg:pb-24">
          <div className="max-w-3xl text-white fade-in">
            <p className="eyebrow !text-gold">Rwanda · Land of a Thousand Hills</p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight sm:text-6xl">Find Your Perfect Stay in Rwanda</h1>
            <p className="mt-5 max-w-2xl text-lg text-white/85">
              Discover exceptional hotels, beautiful lodges, and comfortable apartments across Rwanda. Plan your stay and secure your accommodation before you arrive.
            </p>
          </div>
          <div className="mt-10"><SearchBar /></div>
        </div>
      </section>

      <section className="container-x mt-12">
        <SectionHeading eyebrow="Where to go" title="Popular destinations"
          action={<Link to="/destinations" className="btn-ghost">All destinations <ArrowRight className="h-4 w-4" /></Link>} />
        <Destinations />
      </section>

      <section className="container-x mt-24">
        <SectionHeading eyebrow="Handpicked" title="Featured accommodation"
          action={<Link to="/search" className="btn-ghost">Browse all <ArrowRight className="h-4 w-4" /></Link>} />
        <Featured />
      </section>

      <section className="container-x mt-24">
        <SectionHeading eyebrow="Your style" title="Accommodation categories" />
        <Categories />
      </section>

      <section className="mt-24 bg-forest py-20 text-white">
        <div className="container-x">
          <p className="eyebrow !text-gold">Why Rwanda Stayfinder</p>
          <h2 className="mt-2 max-w-xl text-3xl font-semibold sm:text-4xl">Book your Rwanda stay with confidence</h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
            {WHY.map(([Icon, title, text]) => (
              <div key={title}>
                <div className="inline-flex rounded-xl bg-white/10 p-3 text-gold"><Icon className="h-6 w-6" /></div>
                <h3 className="mt-4 font-sans text-base font-semibold">{title}</h3>
                <p className="mt-2 text-sm text-white/70">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container-x mt-24">
        <SectionHeading eyebrow="Simple" title="How it works" center />
        <ol className="grid gap-4 md:grid-cols-5">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="card relative p-6">
              <span className="font-display text-4xl font-semibold text-gold">{i + 1}</span>
              <h3 className="mt-2 font-sans text-base font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <Testimonials />

      <section className="container-x mt-24">
        <div className="relative overflow-hidden rounded-3xl bg-gold-50 p-8 ring-1 ring-gold/30 sm:p-14">
          <div className="grid items-center gap-8 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <p className="eyebrow">For accommodation providers</p>
              <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">Own a Hotel, Lodge or Apartment in Rwanda?</h2>
              <p className="mt-4 max-w-xl text-muted">Reach travellers planning their trip from Europe, the Americas, Asia and across Africa. Manage rooms, prices and booking requests from one dashboard.</p>
              <ul className="mt-5 space-y-2 text-sm">
                {["Free to create your listing", "You approve every booking request", "Our team reviews listings for quality"].map((t) => (
                  <li key={t} className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-forest" /> {t}</li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-3 lg:items-end">
              <Link to="/list-your-property" className="btn-primary px-8 py-4 text-base">List Your Property <ArrowRight className="h-5 w-5" /></Link>
              <Link to="/search" className="btn-ghost"><Search className="h-4 w-4" /> See how listings look</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
