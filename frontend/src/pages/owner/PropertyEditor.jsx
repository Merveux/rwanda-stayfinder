import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, ImagePlus, Pencil, Plus, Send, Star, Trash2, Upload } from "lucide-react";
import { ConfirmDialog, Modal } from "../../components/Modal";
import { Alert, ErrorState, Field, ImageWithFallback, PageLoader, Spinner, StatusBadge } from "../../components/ui";
import { PageTitle } from "../../layouts/DashboardLayout";
import useFetch from "../../hooks/useFetch";
import { adminApi, catalogApi, ownerApi } from "../../services";
import { apiErrorMessage, applyFieldErrors } from "../../utils/errors";
import { formatMoney, PROPERTY_TYPES, propertyUrl } from "../../utils/format";

const EMPTY = {
  name: "", property_type: "hotel", category: "", destination: "", short_description: "", description: "", address: "",
  latitude: "", longitude: "", star_rating: "", currency: "USD", tax_rate: "18", service_fee_rate: "0",
  check_in_time: "14:00", check_out_time: "11:00", cancellation_policy: "", house_rules: "", contact_email: "",
  contact_phone: "", website: "", booking_mode: "request", amenity_ids: [],
};

function toForm(p) {
  return {
    ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, p[k] ?? EMPTY[k]])),
    destination: p.destination?.slug || "", category: p.category_detail?.id ? String(p.category_detail.id) : "",
    amenity_ids: (p.amenities || []).map((a) => String(a.id)), star_rating: p.star_rating ?? "",
    check_in_time: p.check_in_time?.slice(0, 5), check_out_time: p.check_out_time?.slice(0, 5),
  };
}

function cleanPayload(v) {
  const out = { ...v, amenity_ids: (v.amenity_ids || []).map(Number), category: v.category ? Number(v.category) : null };
  ["latitude", "longitude", "star_rating"].forEach((k) => { if (out[k] === "" || out[k] == null) out[k] = null; });
  return out;
}

function DetailsForm({ property, onSaved }) {
  const { data: destinations } = useFetch(() => catalogApi.destinations(), []);
  const { data: categories } = useFetch(() => catalogApi.categories(), []);
  const { data: amenities } = useFetch(() => catalogApi.amenities(), []);
  const [msg, setMsg] = useState(null);
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({ defaultValues: property ? toForm(property) : EMPTY });
  useEffect(() => { if (property) reset(toForm(property)); }, [property, reset]);

  const onSubmit = async (v) => {
    setMsg(null);
    try {
      const saved = property ? await ownerApi.updateProperty(property.id, cleanPayload(v)) : await ownerApi.createProperty(cleanPayload(v));
      setMsg({ tone: "success", text: "Saved." });
      onSaved(saved);
    } catch (e) {
      applyFieldErrors(e, setError);
      setMsg({ tone: "error", text: apiErrorMessage(e) });
    }
  };
  const err = (k) => errors[k]?.message;
  const cls = (k) => `input ${errors[k] ? "input-error" : ""}`;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="card space-y-6 p-6" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="Property name" htmlFor="pn" error={err("name")} required><input id="pn" className={cls("name")} {...register("name", { required: "Required" })} /></Field></div>
        <Field label="Type" htmlFor="pt" required><select id="pt" className="input" {...register("property_type")}>{PROPERTY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></Field>
        <Field label="Category" htmlFor="pc"><select id="pc" className="input" {...register("category")}><option value="">—</option>{(categories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Destination" htmlFor="pd" error={err("destination")} required>
          <select id="pd" className={cls("destination")} {...register("destination", { required: "Choose a destination" })}>
            <option value="">Choose…</option>{(destinations || []).map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
          </select>
        </Field>
        <Field label="Official star rating" htmlFor="ps" hint="Leave empty if not classified"><select id="ps" className="input" {...register("star_rating")}><option value="">None</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} stars</option>)}</select></Field>
        <div className="sm:col-span-2"><Field label="Short description" htmlFor="psd" error={err("short_description")} hint="One line shown on search cards (max 300)" required><input id="psd" maxLength={300} className={cls("short_description")} {...register("short_description", { required: "Required" })} /></Field></div>
        <div className="sm:col-span-2"><Field label="Full description" htmlFor="pde" error={err("description")} required><textarea id="pde" rows={6} className={cls("description")} {...register("description", { required: "Required", minLength: { value: 50, message: "At least 50 characters." } })} /></Field></div>
        <div className="sm:col-span-2"><Field label="Address" htmlFor="pa"><input id="pa" className="input" {...register("address")} /></Field></div>
        <Field label="Latitude" htmlFor="plat" hint="e.g. -1.9536 (for the map)" error={err("latitude")}><input id="plat" type="number" step="any" className="input" {...register("latitude")} /></Field>
        <Field label="Longitude" htmlFor="plng" hint="e.g. 30.0606" error={err("longitude")}><input id="plng" type="number" step="any" className="input" {...register("longitude")} /></Field>
      </div>

      <fieldset>
        <legend className="label">Facilities</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(amenities || []).map((a) => (
            <label key={a.id} className="flex items-center gap-2 text-sm"><input type="checkbox" value={String(a.id)} className="h-4 w-4 accent-[#174B3B]" {...register("amenity_ids")} /> {a.name}</label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Currency" htmlFor="pcur"><select id="pcur" className="input" {...register("currency")}><option value="USD">USD</option><option value="RWF">RWF</option></select></Field>
        <Field label="Tax rate (%)" htmlFor="ptax" error={err("tax_rate")}><input id="ptax" type="number" step="0.01" min="0" max="50" className="input" {...register("tax_rate")} /></Field>
        <Field label="Service fee (%)" htmlFor="pfee" error={err("service_fee_rate")}><input id="pfee" type="number" step="0.01" min="0" max="30" className="input" {...register("service_fee_rate")} /></Field>
        <Field label="Check-in from" htmlFor="pci"><input id="pci" type="time" className="input" {...register("check_in_time")} /></Field>
        <Field label="Check-out by" htmlFor="pco"><input id="pco" type="time" className="input" {...register("check_out_time")} /></Field>
        <Field label="Booking mode" htmlFor="pbm" hint="Instant booking activates only after admins verify you keep availability up to date.">
          <select id="pbm" className="input" {...register("booking_mode")}><option value="request">Booking request (you confirm)</option><option value="instant">Instant booking</option></select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Cancellation policy" htmlFor="pcp"><textarea id="pcp" rows={4} className="input" {...register("cancellation_policy")} /></Field>
        <Field label="House rules" htmlFor="phr"><textarea id="phr" rows={4} className="input" {...register("house_rules")} /></Field>
        <Field label="Reservations email" htmlFor="pem" error={err("contact_email")}><input id="pem" type="email" className="input" {...register("contact_email")} /></Field>
        <Field label="Reservations phone" htmlFor="pph"><input id="pph" className="input" {...register("contact_phone")} /></Field>
        <Field label="Website" htmlFor="pw" error={err("website")}><input id="pw" type="url" placeholder="https://" className="input" {...register("website")} /></Field>
      </div>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <button className="btn-primary" disabled={isSubmitting}>{isSubmitting && <Spinner className="h-4 w-4" />} {property ? "Save details" : "Create property"}</button>
    </form>
  );
}

function Photos({ property, onChange }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const images = property.images || [];

  const upload = async (files) => {
    setBusy(true); setError("");
    try {
      for (const file of files) {
        if (file.size > 5 * 1024 * 1024) throw new Error(`${file.name} is larger than 5 MB.`);
        const fd = new FormData();
        fd.append("image", file);
        fd.append("caption", file.name.replace(/\.[^.]+$/, ""));
        await ownerApi.uploadImage(property.id, fd);
      }
      onChange();
    } catch (e) { setError(e.response ? apiErrorMessage(e) : e.message); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  const addUrl = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try { await ownerApi.uploadImage(property.id, { image_url: url }); setUrl(""); onChange(); } catch (er) { setError(apiErrorMessage(er)); } finally { setBusy(false); }
  };
  const act = async (fn) => { try { await fn(); onChange(); } catch (e) { setError(apiErrorMessage(e)); } };

  return (
    <div className="card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-xl font-semibold">Photos</h2><p className="text-sm text-muted">JPEG, PNG or WEBP up to 5 MB. The cover photo is shown in search results.</p></div>
        <button className="btn-primary" onClick={() => fileRef.current?.click()} disabled={busy}>{busy ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" />} Upload photos</button>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => upload([...e.target.files])} />
      </div>
      <form onSubmit={addUrl} className="mt-4 flex gap-2">
        <label htmlFor="img-url" className="sr-only">Image URL</label>
        <input id="img-url" type="url" required placeholder="…or paste an image URL" className="input" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button className="btn-outline shrink-0" disabled={busy}><ImagePlus className="h-4 w-4" /> Add</button>
      </form>
      {error && <Alert tone="error" className="mt-4">{error}</Alert>}
      {images.length ? (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((img) => (
            <figure key={img.id} className="group relative overflow-hidden rounded-xl border border-line">
              <ImageWithFallback src={img.url} alt={img.caption} className="aspect-[4/3] w-full" />
              {img.is_cover && <span className="absolute left-2 top-2 rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-ink">Cover</span>}
              <div className="flex justify-between gap-1 bg-white p-2">
                {!img.is_cover ? <button className="btn-ghost px-2 py-1 text-xs" onClick={() => act(() => ownerApi.updateImage(property.id, img.id, { is_cover: true }))}><Star className="h-3.5 w-3.5" /> Make cover</button> : <span />}
                <button className="btn-ghost px-2 py-1 text-xs text-red-700" onClick={() => act(() => ownerApi.deleteImage(property.id, img.id))} aria-label="Delete photo"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </figure>
          ))}
        </div>
      ) : <p className="mt-5 text-sm text-muted">No photos yet. Add at least one before submitting.</p>}
    </div>
  );
}

const ROOM_EMPTY = { name: "", description: "", max_guests: 2, bed_configuration: "", size_sqm: "", price_per_night: "", total_units: 1, breakfast_included: false, image_url: "", is_active: true };

function RoomForm({ open, onClose, propertyId, room, onSaved }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({ defaultValues: ROOM_EMPTY });
  useEffect(() => { if (open) { reset(room ? { ...ROOM_EMPTY, ...room, size_sqm: room.size_sqm ?? "" } : ROOM_EMPTY); setFile(null); setError(""); } }, [open, room, reset]);

  const onSubmit = async (v) => {
    setError("");
    const data = { ...v, property: propertyId, size_sqm: v.size_sqm === "" ? null : v.size_sqm };
    delete data.image; delete data.image_display; delete data.amenity_ids;
    let payload = data;
    if (file) {
      payload = new FormData();
      Object.entries(data).forEach(([k, val]) => val !== null && payload.append(k, val));
      payload.append("image", file);
    }
    try { room ? await ownerApi.updateRoom(room.id, payload) : await ownerApi.createRoom(payload); onSaved(); onClose(); }
    catch (e) { setError(apiErrorMessage(e)); }
  };
  return (
    <Modal open={open} onClose={onClose} title={room ? `Edit ${room.name}` : "Add room type"} size="max-w-2xl">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Room name" htmlFor="rn" error={errors.name?.message} required><input id="rn" className="input" placeholder="e.g. Deluxe Lake View Room" {...register("name", { required: "Required" })} /></Field></div>
          <Field label="Price per night" htmlFor="rp" error={errors.price_per_night?.message} required><input id="rp" type="number" step="0.01" min="1" className="input" {...register("price_per_night", { required: "Required", min: { value: 1, message: "Must be at least 1" } })} /></Field>
          <Field label="Number of rooms of this type" htmlFor="ru" error={errors.total_units?.message} hint="Your total inventory" required><input id="ru" type="number" min="1" className="input" {...register("total_units", { required: "Required", min: { value: 1, message: "At least 1" } })} /></Field>
          <Field label="Max guests per room" htmlFor="rg" required><input id="rg" type="number" min="1" max="20" className="input" {...register("max_guests", { required: true })} /></Field>
          <Field label="Size (m²)" htmlFor="rs"><input id="rs" type="number" min="1" className="input" {...register("size_sqm")} /></Field>
          <div className="sm:col-span-2"><Field label="Beds" htmlFor="rb"><input id="rb" className="input" placeholder="1 king bed or 2 twin beds" {...register("bed_configuration")} /></Field></div>
          <div className="sm:col-span-2"><Field label="Description" htmlFor="rd"><textarea id="rd" rows={3} className="input" {...register("description")} /></Field></div>
          <Field label="Room photo" htmlFor="rf" hint="JPEG/PNG/WEBP, max 5 MB"><input id="rf" type="file" accept="image/jpeg,image/png,image/webp" className="input" onChange={(e) => setFile(e.target.files[0] || null)} /></Field>
          <Field label="…or photo URL" htmlFor="ri"><input id="ri" type="url" className="input" {...register("image_url")} /></Field>
        </div>
        <div className="flex flex-wrap gap-6 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#174B3B]" {...register("breakfast_included")} /> Breakfast included</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#174B3B]" {...register("is_active")} /> Bookable (active)</label>
        </div>
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex justify-end gap-3"><button type="button" className="btn-outline" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={isSubmitting}>{isSubmitting && <Spinner className="h-4 w-4" />} Save room</button></div>
      </form>
    </Modal>
  );
}

function Rooms({ property, onChange }) {
  const { data: rooms, loading, reload } = useFetch(() => ownerApi.rooms(property.id), [property.id]);
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const refresh = () => { reload(); onChange(); };
  return (
    <div className="card p-6">
      <div className="flex items-center justify-between gap-3">
        <div><h2 className="text-xl font-semibold">Room types & prices</h2><p className="text-sm text-muted">Inventory = how many rooms of each type you have.</p></div>
        <button className="btn-primary" onClick={() => { setEditing(null); setOpen(true); }}><Plus className="h-4 w-4" /> Add room</button>
      </div>
      {loading ? <PageLoader /> : rooms?.length ? (
        <div className="mt-5 divide-y divide-line">
          {rooms.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-4 py-3">
              <ImageWithFallback src={r.image_display} alt={r.name} className="h-14 w-20 rounded-lg" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{r.name} {!r.is_active && <span className="text-xs font-normal text-muted">(inactive)</span>}</p>
                <p className="text-sm text-muted">{formatMoney(r.price_per_night, r.currency)} / night · {r.total_units} rooms · sleeps {r.max_guests}</p>
              </div>
              <button className="btn-outline py-1.5 text-xs" onClick={() => { setEditing(r); setOpen(true); }}><Pencil className="h-3.5 w-3.5" /> Edit</button>
              <button className="btn-ghost py-1.5 text-xs text-red-700" onClick={() => setToDelete(r)}><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          ))}
        </div>
      ) : <p className="mt-5 text-sm text-muted">No rooms yet. Add at least one room type with a nightly price.</p>}
      <RoomForm open={open} onClose={() => setOpen(false)} propertyId={property.id} room={editing} onSaved={refresh} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} danger title={`Delete ${toDelete?.name}?`}
        message="If this room type has bookings it will be deactivated instead of deleted." confirmLabel="Delete"
        onConfirm={async () => { await ownerApi.deleteRoom(toDelete.id); refresh(); }} />
    </div>
  );
}

function AdminControls({ property, onChange }) {
  const [reject, setReject] = useState(false);
  const [msg, setMsg] = useState("");
  const run = async (fn, text) => { try { await fn(); setMsg(text); onChange(); } catch (e) { setMsg(apiErrorMessage(e)); } };
  return (
    <div className="card space-y-4 border-gold/40 p-6">
      <h2 className="text-xl font-semibold">Administrator controls</h2>
      <div className="flex flex-wrap gap-2">
        {property.status !== "approved" && <button className="btn-primary" onClick={() => run(() => adminApi.approve(property.id), "Approved and now live.")}><Check className="h-4 w-4" /> Approve</button>}
        {property.status === "pending" && <button className="btn-outline text-red-700" onClick={() => setReject(true)}>Reject with reason</button>}
        {property.status === "approved" && <button className="btn-outline text-red-700" onClick={() => run(() => adminApi.suspend(property.id), "Suspended.")}>Suspend</button>}
      </div>
      <div className="flex flex-wrap gap-6 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#174B3B]" checked={!!property.is_featured} onChange={(e) => run(() => adminApi.propertySettings(property.id, { is_featured: e.target.checked }), "Updated.")} /> Featured on homepage</label>
        <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#174B3B]" checked={!!property.live_inventory_verified} onChange={(e) => run(() => adminApi.propertySettings(property.id, { live_inventory_verified: e.target.checked }), "Updated.")} /> Live inventory verified (allows instant booking)</label>
      </div>
      {msg && <Alert tone="info">{msg}</Alert>}
      <ConfirmDialog open={reject} onClose={() => setReject(false)} danger title="Reject listing" message="The owner will see your reason and can resubmit."
        withInput inputRequired inputLabel="What needs to change?" confirmLabel="Reject" onConfirm={(reason) => run(() => adminApi.reject(property.id, reason), "Rejected.")} />
    </div>
  );
}

export default function PropertyEditor({ admin = false }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: property, loading, error, reload, setData } = useFetch(() => ownerApi.property(id), [id], { enabled: !!id });
  const [tab, setTab] = useState("details");
  const [submitMsg, setSubmitMsg] = useState(null);
  const base = admin ? "/admin/properties" : "/owner/properties";

  if (id && loading) return <PageLoader />;
  if (id && error) return <ErrorState message={error} onRetry={reload} />;

  if (!id) {
    return (
      <>
        <Link to={base} className="btn-ghost -ml-3 mb-3"><ArrowLeft className="h-4 w-4" /> Back</Link>
        <PageTitle title="Add a property" subtitle="Start with the details. You'll add photos and rooms next." />
        <DetailsForm onSaved={(p) => navigate(`${base}/${p.id}`, { replace: true })} />
      </>
    );
  }

  const submit = async () => {
    setSubmitMsg(null);
    try { await ownerApi.submitProperty(property.id); setSubmitMsg({ tone: "success", text: "Submitted! Our team will review your listing and notify you." }); reload(); }
    catch (e) { setSubmitMsg({ tone: "error", text: apiErrorMessage(e) }); }
  };
  const canSubmit = !admin && ["draft", "rejected"].includes(property.status);
  const tabs = [["details", "Details"], ["photos", `Photos (${property.images?.length || 0})`], ["rooms", "Rooms & prices"]];

  return (
    <>
      <Link to={base} className="btn-ghost -ml-3 mb-3"><ArrowLeft className="h-4 w-4" /> Back</Link>
      <PageTitle title={property.name}
        subtitle={<span className="flex items-center gap-2"><StatusBadge status={property.status} /> {property.status === "approved" ? "Live on the website." : property.status === "pending" ? "Waiting for admin approval." : "Not visible to travellers yet."}</span>}
        action={<div className="flex gap-2">
          <Link to={propertyUrl(property)} className="btn-outline">Preview</Link>
          {canSubmit && <button className="btn-gold" onClick={submit}><Send className="h-4 w-4" /> Submit for approval</button>}
        </div>} />
      {property.status === "rejected" && property.rejection_reason && <Alert tone="error" className="mb-4"><strong>Changes requested:</strong> {property.rejection_reason}</Alert>}
      {submitMsg && <Alert tone={submitMsg.tone} className="mb-4">{submitMsg.text}</Alert>}
      {admin && <div className="mb-6"><AdminControls property={property} onChange={reload} /></div>}

      <div className="mb-5 flex gap-2 overflow-x-auto" role="tablist">
        {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={`chip shrink-0 ${tab === k ? "chip-active" : ""}`} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === "details" && <DetailsForm property={property} onSaved={(p) => setData(p)} />}
      {tab === "photos" && <Photos property={property} onChange={reload} />}
      {tab === "rooms" && <Rooms property={property} onChange={reload} />}
    </>
  );
}
