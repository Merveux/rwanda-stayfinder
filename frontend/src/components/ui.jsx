import { useState } from "react";
import { AlertCircle, ChevronLeft, ChevronRight, ImageOff, Info, Loader2, Star } from "lucide-react";
import { STATUS_STYLES } from "../utils/format";

export function Spinner({ className = "h-5 w-5" }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden="true" />;
}

export function PageLoader({ label = "Loading…" }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-muted" role="status">
      <Spinner className="h-8 w-8 text-forest" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon = Info, title, message, action }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center fade-in">
      <div className="mb-4 rounded-full bg-forest-50 p-4 text-forest"><Icon className="h-7 w-7" /></div>
      <h3 className="text-xl font-semibold">{title}</h3>
      {message && <p className="mt-2 max-w-md text-sm text-muted">{message}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="flex-1">
        <p>{message}</p>
        {onRetry && <button onClick={onRetry} className="mt-2 font-semibold underline">Try again</button>}
      </div>
    </div>
  );
}

export function Alert({ tone = "info", children, className = "" }) {
  const tones = {
    info: "border-sky-200 bg-sky-50 text-sky-900",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
    error: "border-red-200 bg-red-50 text-red-800",
  };
  return <div className={`rounded-xl border p-3.5 text-sm ${tones[tone]} ${className}`} role={tone === "error" ? "alert" : "status"}>{children}</div>;
}

export function StatusBadge({ status, label }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLES[status] || STATUS_STYLES.draft}`}>
      {label || String(status).replace(/_/g, " ")}
    </span>
  );
}

export function DemoBadge({ className = "" }) {
  return (
    <span title="Demonstration listing. Prices and availability are illustrative, not verified commercial information."
      className={`inline-flex items-center rounded-full bg-gold-50 px-2.5 py-0.5 text-[11px] font-semibold text-gold-600 ring-1 ring-gold/30 ${className}`}>
      Demo listing · sample prices
    </span>
  );
}

export function RatingBadge({ rating, count }) {
  if (rating == null) return null; // only verified ratings are shown
  return (
    <span className="inline-flex items-center gap-1 text-sm font-semibold text-ink">
      <Star className="h-4 w-4 fill-gold text-gold" /> {rating.toFixed(1)}
      {count != null && <span className="font-normal text-muted">({count} verified)</span>}
    </span>
  );
}

export function ImageWithFallback({ src, alt, className = "", label }) {
  const [failed, setFailed] = useState(!src);
  if (failed) {
    return (
      <div className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-forest to-forest-600 text-white/80 ${className}`} role="img" aria-label={alt}>
        <ImageOff className="h-7 w-7" />
        {label && <span className="px-3 text-center font-display text-lg text-white">{label}</span>}
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={`object-cover ${className}`} />;
}

export function Field({ label, error, hint, children, htmlFor, required }) {
  return (
    <div>
      {label && <label htmlFor={htmlFor} className="label">{label}{required && <span className="text-red-700"> *</span>}</label>}
      {children}
      {hint && !error && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}

export function SectionHeading({ eyebrow, title, subtitle, action, center }) {
  return (
    <div className={`mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between ${center ? "items-center text-center sm:flex-col sm:items-center" : ""}`}>
      <div className={center ? "max-w-2xl" : ""}>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h2 className="text-3xl font-semibold text-ink sm:text-4xl">{title}</h2>
        {subtitle && <p className="mt-3 text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Pagination({ page, count, pageSize = 12, onChange }) {
  const pages = Math.ceil((count || 0) / pageSize);
  if (pages <= 1) return null;
  return (
    <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Pagination">
      <button className="btn-outline px-3" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
      <span className="px-3 text-sm text-muted">Page {page} of {pages}</span>
      <button className="btn-outline px-3" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
    </nav>
  );
}

export function StatCard({ label, value, icon: Icon, tone = "forest" }) {
  const tones = { forest: "bg-forest-50 text-forest", gold: "bg-gold-50 text-gold-600", red: "bg-red-50 text-red-700", sky: "bg-sky-50 text-sky-700" };
  return (
    <div className="card flex items-center gap-4 p-5">
      {Icon && <div className={`rounded-xl p-3 ${tones[tone]}`}><Icon className="h-5 w-5" /></div>}
      <div>
        <p className="text-sm text-muted">{label}</p>
        <p className="text-2xl font-semibold text-ink">{value}</p>
      </div>
    </div>
  );
}
