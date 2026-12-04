import { Link } from "react-router-dom";
import { ArrowRight, MapPin } from "lucide-react";
import { ErrorState, ImageWithFallback, PageLoader } from "../components/ui";
import useFetch from "../hooks/useFetch";
import { catalogApi } from "../services";

export default function Destinations() {
  const { data, loading, error, reload } = useFetch(() => catalogApi.destinations(), []);
  return (
    <div className="container-x py-12">
      <p className="eyebrow">Explore Rwanda</p>
      <h1 className="mt-2 text-4xl font-semibold sm:text-5xl">Destinations</h1>
      <p className="mt-3 max-w-2xl text-muted">From the capital to volcanoes, rainforest, savannah and lakeshore, Rwanda's highlights are a few hours' drive apart.</p>
      <div className="mt-10">
        {loading ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : (
          <div className="grid gap-6 md:grid-cols-2">
            {data.map((d) => (
              <article key={d.slug} className="card group overflow-hidden sm:flex">
                <ImageWithFallback src={d.cover_image} alt={d.name} label={d.name} className="h-56 w-full transition duration-500 group-hover:scale-105 sm:h-auto sm:w-2/5" />
                <div className="flex flex-1 flex-col p-6">
                  <p className="flex items-center gap-1 text-xs text-muted"><MapPin className="h-3.5 w-3.5" /> {d.province}</p>
                  <h2 className="mt-1 text-2xl font-semibold">{d.name}</h2>
                  <p className="mt-1 text-sm font-medium text-forest">{d.tagline}</p>
                  <p className="mt-3 text-sm text-ink/75">{d.description}</p>
                  <Link to={`/search?destination=${d.slug}`} className="btn-outline mt-auto self-start py-2">
                    {d.property_count} {d.property_count === 1 ? "stay" : "stays"} <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
