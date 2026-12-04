import { Link } from "react-router-dom";
import { CalendarDays, Users } from "lucide-react";
import { ImageWithFallback, StatusBadge } from "./ui";
import { formatDate, formatMoney } from "../utils/format";

export default function BookingRow({ booking: b, to, actions, showGuest }) {
  return (
    <article className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
      <ImageWithFallback src={b.property_cover} alt={b.property_name} className="h-28 w-full shrink-0 rounded-xl sm:h-20 sm:w-28" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={b.status} />
          {b.cancellation_requested && <StatusBadge status="pending" label="Cancellation requested" />}
          <span className="text-xs text-muted">{b.reference}</span>
        </div>
        <h3 className="mt-1 truncate font-sans text-base font-semibold">
          {to ? <Link to={to} className="hover:text-forest">{b.property_name}</Link> : b.property_name}
        </h3>
        <p className="mt-0.5 flex flex-wrap gap-x-4 text-sm text-muted">
          <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> {formatDate(b.check_in)} → {formatDate(b.check_out)}</span>
          <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {b.guests} · {b.rooms.map((r) => `${r.quantity}× ${r.room_type_name}`).join(", ")}</span>
        </p>
        {showGuest && <p className="mt-0.5 text-sm text-ink/80">{b.guest_full_name} · {b.guest_email} · {b.guest_phone}{b.guest_country && ` · ${b.guest_country}`}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
        <p className="font-semibold text-forest">{formatMoney(b.total_amount, b.currency)}</p>
        {actions}
      </div>
    </article>
  );
}
