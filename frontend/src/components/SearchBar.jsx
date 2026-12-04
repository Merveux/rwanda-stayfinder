import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BedDouble, Building, CalendarDays, MapPin, Search, Users } from "lucide-react";
import { catalogApi } from "../services";
import { addDays, PROPERTY_TYPES, todayISO } from "../utils/format";

export default function SearchBar({ initial = {}, variant = "hero", onSearch }) {
  const navigate = useNavigate();
  const [destinations, setDestinations] = useState([]);
  const [f, setF] = useState({
    destination: initial.destination || "",
    check_in: initial.check_in || "",
    check_out: initial.check_out || "",
    guests: initial.guests || "2",
    rooms: initial.rooms || "1",
    type: initial.type || "",
  });
  const [error, setError] = useState("");

  useEffect(() => { catalogApi.destinations().then(setDestinations).catch(() => setDestinations([])); }, []);

  const set = (k) => (e) => {
    const v = e.target.value;
    setF((prev) => {
      const next = { ...prev, [k]: v };
      if (k === "check_in" && v && (!prev.check_out || prev.check_out <= v)) next.check_out = addDays(v, 2);
      return next;
    });
  };

  const submit = (e) => {
    e.preventDefault();
    if ((f.check_in && !f.check_out) || (f.check_out && !f.check_in)) return setError("Choose both check-in and check-out dates.");
    if (f.check_in && f.check_out <= f.check_in) return setError("Check-out must be after check-in.");
    if (Number(f.guests) < Number(f.rooms)) return setError("Each room needs at least one guest.");
    setError("");
    const params = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== ""));
    if (onSearch) onSearch(params);
    else navigate(`/search?${new URLSearchParams(params)}`);
  };

  const hero = variant === "hero";
  const box = "flex items-center gap-2.5 rounded-xl px-3 py-2 transition focus-within:bg-cream";
  const lab = "block text-[11px] font-semibold uppercase tracking-wider text-muted";
  const ctl = "w-full bg-transparent text-sm font-medium text-ink outline-none";

  return (
    <form onSubmit={submit} className={`${hero ? "rounded-3xl bg-white p-3 shadow-2xl shadow-ink/20" : "card p-2"}`} aria-label="Search accommodation">
      <div className={`grid gap-1 ${hero ? "md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_.7fr_.7fr_1fr_auto]" : "md:grid-cols-3 lg:grid-cols-[1.4fr_1fr_1fr_.7fr_.7fr_1fr_auto]"}`}>
        <div className={box}>
          <MapPin className="h-5 w-5 shrink-0 text-gold-600" />
          <div className="w-full">
            <label htmlFor="sb-dest" className={lab}>Destination</label>
            <select id="sb-dest" value={f.destination} onChange={set("destination")} className={ctl}>
              <option value="">Anywhere in Rwanda</option>
              {destinations.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
            </select>
          </div>
        </div>
        <div className={box}>
          <CalendarDays className="h-5 w-5 shrink-0 text-gold-600" />
          <div className="w-full">
            <label htmlFor="sb-in" className={lab}>Check-in</label>
            <input id="sb-in" type="date" min={todayISO()} value={f.check_in} onChange={set("check_in")} className={ctl} />
          </div>
        </div>
        <div className={box}>
          <CalendarDays className="h-5 w-5 shrink-0 text-gold-600" />
          <div className="w-full">
            <label htmlFor="sb-out" className={lab}>Check-out</label>
            <input id="sb-out" type="date" min={f.check_in ? addDays(f.check_in, 1) : todayISO()} value={f.check_out} onChange={set("check_out")} className={ctl} />
          </div>
        </div>
        <div className={box}>
          <Users className="h-5 w-5 shrink-0 text-gold-600" />
          <div className="w-full">
            <label htmlFor="sb-guests" className={lab}>Guests</label>
            <input id="sb-guests" type="number" min="1" max="50" value={f.guests} onChange={set("guests")} className={ctl} />
          </div>
        </div>
        <div className={box}>
          <BedDouble className="h-5 w-5 shrink-0 text-gold-600" />
          <div className="w-full">
            <label htmlFor="sb-rooms" className={lab}>Rooms</label>
            <input id="sb-rooms" type="number" min="1" max="20" value={f.rooms} onChange={set("rooms")} className={ctl} />
          </div>
        </div>
        <div className={box}>
          <Building className="h-5 w-5 shrink-0 text-gold-600" />
          <div className="w-full">
            <label htmlFor="sb-type" className={lab}>Type</label>
            <select id="sb-type" value={f.type} onChange={set("type")} className={ctl}>
              <option value="">All types</option>
              {PROPERTY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
        </div>
        <button type="submit" className={`btn-primary rounded-2xl ${hero ? "py-4 md:col-span-2 lg:col-span-1" : "md:col-span-3 lg:col-span-1"}`}>
          <Search className="h-5 w-5" /> <span>Find Accommodation</span>
        </button>
      </div>
      {error && <p className="px-3 pt-2 text-sm text-red-700" role="alert">{error}</p>}
    </form>
  );
}
