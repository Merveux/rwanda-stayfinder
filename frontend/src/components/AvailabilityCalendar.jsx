import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import useFetch from "../hooks/useFetch";
import { propertyApi } from "../services";
import { Spinner } from "./ui";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function monthKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Month grid built from /properties/{id}/calendar/ — real inventory minus confirmed bookings. */
export default function AvailabilityCalendar({ propertyId, onPick, selected = {} }) {
  const [cursor, setCursor] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const month = monthKey(cursor);
  const { data, loading, error } = useFetch(() => propertyApi.calendar(propertyId, month), [propertyId, month]);
  const isCurrentMonth = month === monthKey(new Date());

  const shift = (n) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + n, 1));
  const leading = (new Date(cursor.getFullYear(), cursor.getMonth(), 1).getDay() + 6) % 7;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button className="rounded-full p-2 hover:bg-cream disabled:opacity-30" onClick={() => shift(-1)} disabled={isCurrentMonth} aria-label="Previous month"><ChevronLeft className="h-5 w-5" /></button>
        <p className="font-semibold">{cursor.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</p>
        <button className="rounded-full p-2 hover:bg-cream" onClick={() => shift(1)} aria-label="Next month"><ChevronRight className="h-5 w-5" /></button>
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : (
        <div className="relative">
          {loading && <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/60"><Spinner className="h-6 w-6 text-forest" /></div>}
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {WEEKDAYS.map((d) => <div key={d} className="py-1 font-semibold text-muted">{d}</div>)}
            {Array.from({ length: leading }).map((_, i) => <div key={`e${i}`} />)}
            {(data?.days || []).map((day) => {
              const dnum = Number(day.date.slice(8));
              const free = day.available_units > 0 && !day.past;
              const isSel = day.date === selected.check_in || day.date === selected.check_out;
              const inRange = selected.check_in && selected.check_out && day.date > selected.check_in && day.date < selected.check_out;
              return (
                <button key={day.date} type="button" disabled={!free} onClick={() => onPick?.(day.date)}
                  title={day.past ? "Past date" : free ? `${day.available_units} room(s) free` : "No rooms free"}
                  className={`rounded-lg py-2 transition ${isSel ? "bg-forest text-white" : inRange ? "bg-forest-50 text-forest" : free ? "bg-emerald-50 text-emerald-900 hover:bg-emerald-100" : "bg-zinc-50 text-zinc-400 line-through"}`}>
                  {dnum}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-emerald-100" /> Rooms free</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-zinc-100" /> Unavailable</span>
          </div>
          {data?.subject_to_confirmation && (
            <p className="mt-2 text-xs text-muted">This property confirms each request, so availability shown is subject to confirmation.</p>
          )}
        </div>
      )}
    </div>
  );
}
