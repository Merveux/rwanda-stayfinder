import { Link } from "react-router-dom";

export default function Logo({ light = false }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="Rwanda Stayfinder home">
      <svg viewBox="0 0 64 64" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill={light ? "#F7F7F1" : "#174B3B"} />
        <path d="M10 46 L26 24 L34 34 L40 27 L54 46 Z" fill="#D5A64A" />
        <circle cx="44" cy="17" r="5" fill={light ? "#174B3B" : "#F7F7F1"} />
      </svg>
      <span className="leading-tight">
        <span className={`block font-display text-lg font-semibold ${light ? "text-white" : "text-forest"}`}>Rwanda Stayfinder</span>
        <span className={`block text-[10px] font-medium uppercase tracking-[0.2em] ${light ? "text-gold" : "text-gold-600"}`}>Discover. Compare. Book.</span>
      </span>
    </Link>
  );
}
