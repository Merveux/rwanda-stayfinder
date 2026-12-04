import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { CalendarRange } from "lucide-react";
import { Alert, EmptyState, ErrorState, Field, PageLoader, Spinner } from "../../components/ui";
import { PageTitle } from "../../layouts/DashboardLayout";
import useFetch from "../../hooks/useFetch";
import { ownerApi } from "../../services";
import { apiErrorMessage } from "../../utils/errors";
import { addDays, formatDate, formatMoney, todayISO } from "../../utils/format";

export default function OwnerInventory() {
  const { data: props, loading: pl } = useFetch(() => ownerApi.properties(), []);
  const [propertyId, setPropertyId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [start, setStart] = useState(todayISO());
  const { data: rooms } = useFetch(() => ownerApi.rooms(propertyId), [propertyId], { enabled: !!propertyId });
  const { data: inv, loading, error, reload } = useFetch(
    () => ownerApi.inventory({ room_type: roomId, start, end: addDays(start, 27) }), [roomId, start], { enabled: !!roomId });
  const [msg, setMsg] = useState(null);
  const { register, handleSubmit, setValue, formState: { isSubmitting } } = useForm({
    defaultValues: { start_date: todayISO(), end_date: addDays(todayISO(), 6), units_available: 0, price_override: "", note: "" },
  });

  useEffect(() => { if (props?.results?.length && !propertyId) setPropertyId(props.results[0].id); }, [props, propertyId]);
  useEffect(() => { if (rooms?.length) setRoomId(rooms[0].id); else setRoomId(""); }, [rooms]);
  useEffect(() => { if (inv) setValue("units_available", inv.total_units); }, [inv?.room_type]); // eslint-disable-line

  const save = (clear) => handleSubmit(async (v) => {
    setMsg(null);
    try {
      const r = await ownerApi.setInventory({ room_type: roomId, ...v, price_override: v.price_override || null, clear });
      setMsg({ tone: "success", text: `${clear ? "Reset" : "Updated"} ${r.updated_dates} day(s).` });
      reload();
    } catch (e) { setMsg({ tone: "error", text: apiErrorMessage(e) }); }
  });

  if (pl) return <PageLoader />;
  if (!props?.results?.length) return <EmptyState icon={CalendarRange} title="No properties yet" message="Add a property and rooms first." action={<Link to="/owner/properties/new" className="btn-primary">Add property</Link>} />;

  return (
    <>
      <PageTitle title="Availability & rates" subtitle="Close dates, reduce rooms sold here, or change prices for specific dates. Confirmed bookings are counted automatically." />
      <div className="card mb-6 grid gap-4 p-5 sm:grid-cols-3">
        <Field label="Property" htmlFor="inv-p"><select id="inv-p" className="input" value={propertyId} onChange={(e) => setPropertyId(e.target.value)}>{props.results.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        <Field label="Room type" htmlFor="inv-r"><select id="inv-r" className="input" value={roomId} onChange={(e) => setRoomId(e.target.value)}>{(rooms || []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
        <Field label="Show 4 weeks from" htmlFor="inv-s"><input id="inv-s" type="date" className="input" value={start} onChange={(e) => setStart(e.target.value || todayISO())} /></Field>
      </div>

      {!roomId ? <Alert tone="info">This property has no room types yet.</Alert> : (
        <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
          <div className="card overflow-x-auto">
            {loading ? <PageLoader /> : error ? <div className="p-5"><ErrorState message={error} onRetry={reload} /></div> : (
              <table className="w-full text-sm">
                <thead className="bg-cream text-left text-xs uppercase tracking-wide text-muted">
                  <tr><th className="p-3">Date</th><th className="p-3">Rooms for sale</th><th className="p-3">Booked</th><th className="p-3">Free</th><th className="p-3">Rate</th><th className="p-3">Note</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {inv.days.map((d) => (
                    <tr key={d.date} className={d.capacity === 0 ? "bg-zinc-50 text-muted" : ""}>
                      <td className="p-3 font-medium">{formatDate(d.date, { weekday: "short", day: "numeric", month: "short" })}</td>
                      <td className="p-3">{d.capacity}{d.override && <span className="ml-1 text-xs text-gold-600">•</span>}</td>
                      <td className="p-3">{d.booked}</td>
                      <td className={`p-3 font-semibold ${d.free === 0 ? "text-red-700" : "text-emerald-700"}`}>{d.free}</td>
                      <td className="p-3">{formatMoney(d.rate, inv.currency)}</td>
                      <td className="p-3 text-xs text-muted">{d.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <form className="card h-fit space-y-4 p-5" onSubmit={save(false)}>
            <h2 className="text-lg font-semibold">Update a date range</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="From" htmlFor="u-s"><input id="u-s" type="date" min={todayISO()} className="input" {...register("start_date", { required: true })} /></Field>
              <Field label="To (inclusive)" htmlFor="u-e"><input id="u-e" type="date" min={todayISO()} className="input" {...register("end_date", { required: true })} /></Field>
            </div>
            <Field label="Rooms for sale" htmlFor="u-u" hint="Set 0 to close these dates."><input id="u-u" type="number" min="0" max={inv?.total_units} className="input" {...register("units_available", { required: true })} /></Field>
            <Field label="Special nightly rate (optional)" htmlFor="u-p"><input id="u-p" type="number" step="0.01" min="1" className="input" {...register("price_override")} /></Field>
            <Field label="Note (optional)" htmlFor="u-n"><input id="u-n" className="input" placeholder="e.g. Maintenance" {...register("note")} /></Field>
            {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
            <button className="btn-primary w-full" disabled={isSubmitting}>{isSubmitting && <Spinner className="h-4 w-4" />} Save range</button>
            <button type="button" className="btn-outline w-full" onClick={save(true)} disabled={isSubmitting}>Reset range to defaults</button>
          </form>
        </div>
      )}
    </>
  );
}
