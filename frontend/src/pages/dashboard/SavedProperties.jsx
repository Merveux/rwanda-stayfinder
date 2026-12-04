import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import PropertyCard from "../../components/PropertyCard";
import { EmptyState, ErrorState, PageLoader } from "../../components/ui";
import { PageTitle } from "../../layouts/DashboardLayout";
import { useWishlist } from "../../context/WishlistContext";
import useFetch from "../../hooks/useFetch";
import { customerApi } from "../../services";

export default function SavedProperties() {
  const { ids } = useWishlist();
  const { data, loading, error, reload } = useFetch(() => customerApi.wishlist(), []);
  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const items = (data.results || []).filter((w) => ids.has(w.property.id));
  return (
    <>
      <PageTitle title="Saved properties" subtitle="Places you're considering." />
      {items.length ? (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{items.map((w) => <PropertyCard key={w.id} property={w.property} />)}</div>
      ) : (
        <EmptyState icon={Heart} title="Nothing saved yet" message="Tap the heart on any property to save it here."
          action={<Link to="/search" className="btn-primary">Browse stays</Link>} />
      )}
    </>
  );
}
