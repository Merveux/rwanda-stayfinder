import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmDialog, Modal } from "../../components/Modal";
import { Alert, ErrorState, PageLoader, Spinner } from "../../components/ui";
import { PageTitle } from "../../layouts/DashboardLayout";
import useFetch from "../../hooks/useFetch";
import { adminApi, catalogApi } from "../../services";
import { apiErrorMessage } from "../../utils/errors";
import { PROPERTY_TYPES } from "../../utils/format";

/** Generic list + modal editor for a simple catalogue resource. */
function Resource({ title, load, save, remove, keyOf, columns, fields, blank }) {
  const { data, loading, error, reload } = useFetch(load, []);
  const [editing, setEditing] = useState(null); // object or {} for new
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [del, setDel] = useState(null);
  const [listErr, setListErr] = useState("");
  useEffect(() => { if (editing) { setForm({ ...blank, ...editing }); setErr(""); } }, [editing]); // eslint-disable-line

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { await save(editing[keyOf] ? editing[keyOf] : null, form); setEditing(null); reload(); }
    catch (er) { setErr(apiErrorMessage(er)); } finally { setBusy(false); }
  };

  return (
    <section className="card p-5">
      <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-semibold">{title}</h2><button className="btn-primary py-2" onClick={() => setEditing({})}><Plus className="h-4 w-4" /> Add</button></div>
      {listErr && <Alert tone="error" className="mb-3">{listErr}</Alert>}
      {loading ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : (
        <div className="divide-y divide-line">
          {(data || []).map((row) => (
            <div key={row[keyOf]} className="flex items-center gap-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">{columns(row)}</div>
              <button className="btn-ghost px-2 py-1" onClick={() => setEditing(row)} aria-label="Edit"><Pencil className="h-4 w-4" /></button>
              <button className="btn-ghost px-2 py-1 text-red-700" onClick={() => setDel(row)} aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.[keyOf] ? `Edit ${title.toLowerCase()}` : `Add ${title.toLowerCase()}`}>
        <form onSubmit={submit} className="space-y-3">
          {fields.map(([name, label, type = "text", options]) => (
            <div key={name}>
              <label className="label" htmlFor={`f-${name}`}>{label}</label>
              {type === "textarea" ? <textarea id={`f-${name}`} rows={3} className="input" value={form[name] ?? ""} onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
                : type === "select" ? <select id={`f-${name}`} className="input" value={form[name] ?? ""} onChange={(e) => setForm({ ...form, [name]: e.target.value })}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                : type === "checkbox" ? <input id={`f-${name}`} type="checkbox" className="h-4 w-4 accent-[#174B3B]" checked={!!form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.checked })} />
                : <input id={`f-${name}`} type={type} className="input" value={form[name] ?? ""} onChange={(e) => setForm({ ...form, [name]: e.target.value })} />}
            </div>
          ))}
          {err && <Alert tone="error">{err}</Alert>}
          <div className="flex justify-end gap-2"><button type="button" className="btn-outline" onClick={() => setEditing(null)}>Cancel</button><button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Save</button></div>
        </form>
      </Modal>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} danger title="Delete item?" message="Items used by properties cannot be deleted." confirmLabel="Delete"
        onConfirm={async () => { setListErr(""); try { await remove(del[keyOf]); reload(); } catch (e) { setListErr(apiErrorMessage(e)); } }} />
    </section>
  );
}

function FaqEditor() {
  const { data, loading, error, reload } = useFetch(() => catalogApi.content("faq").catch((e) => (e.response?.status === 404 ? null : Promise.reject(e))), []);
  const [items, setItems] = useState([]);
  const [msg, setMsg] = useState(null);
  useEffect(() => { setItems(data?.data?.items || []); }, [data]);
  const save = async () => {
    try { await adminApi.saveContent("faq", { title: "Frequently Asked Questions", data: { items: items.filter((i) => i.q.trim()) } }, !!data); setMsg({ tone: "success", text: "FAQ saved." }); reload(); }
    catch (e) { setMsg({ tone: "error", text: apiErrorMessage(e) }); }
  };
  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  return (
    <section className="card p-5">
      <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-semibold">FAQ page</h2><button className="btn-outline py-2" onClick={() => setItems([...items, { q: "", a: "" }])}><Plus className="h-4 w-4" /> Add question</button></div>
      <div className="space-y-4">
        {items.map((it, i) => (
          <div key={i} className="rounded-xl border border-line p-3">
            <input className="input font-semibold" placeholder="Question" aria-label={`Question ${i + 1}`} value={it.q} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)))} />
            <textarea className="input mt-2" rows={3} placeholder="Answer" aria-label={`Answer ${i + 1}`} value={it.a} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)))} />
            <button className="btn-ghost mt-1 px-2 py-1 text-xs text-red-700" onClick={() => setItems(items.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5" /> Remove</button>
          </div>
        ))}
      </div>
      {msg && <Alert tone={msg.tone} className="mt-4">{msg.text}</Alert>}
      <button className="btn-primary mt-4" onClick={save}>Save FAQ</button>
    </section>
  );
}

export default function AdminCatalog() {
  return (
    <>
      <PageTitle title="Catalogue & website content" subtitle="Destinations, categories, facilities and FAQ." />
      <div className="space-y-6">
        <Resource title="Destinations" load={catalogApi.destinations} keyOf="slug"
          save={(slug, f) => adminApi.saveDestination(slug, { name: f.name, province: f.province, tagline: f.tagline, description: f.description, image_url: f.image_url, sort_order: Number(f.sort_order || 0), is_featured: !!f.is_featured })}
          remove={adminApi.deleteDestination} blank={{ name: "", province: "", tagline: "", description: "", image_url: "", sort_order: 0, is_featured: true }}
          columns={(d) => <><span className="font-semibold">{d.name}</span> <span className="text-muted">· {d.province} · {d.property_count} stays</span></>}
          fields={[["name", "Name"], ["province", "Province"], ["tagline", "Tagline"], ["description", "Description", "textarea"], ["image_url", "Image URL", "url"], ["sort_order", "Sort order", "number"], ["is_featured", "Show on homepage", "checkbox"]]} />
        <Resource title="Categories" load={catalogApi.categories} keyOf="slug"
          save={(slug, f) => adminApi.saveCategory(slug, { name: f.name, property_type: f.property_type, description: f.description, image_url: f.image_url, sort_order: Number(f.sort_order || 0) })}
          remove={adminApi.deleteCategory} blank={{ name: "", property_type: "hotel", description: "", image_url: "", sort_order: 0 }}
          columns={(c) => <><span className="font-semibold">{c.name}</span> <span className="text-muted">· {c.property_count} listed</span></>}
          fields={[["name", "Name"], ["property_type", "Property type", "select", PROPERTY_TYPES.map((t) => [t.value, t.label])], ["description", "Description"], ["image_url", "Image URL", "url"], ["sort_order", "Sort order", "number"]]} />
        <Resource title="Facilities" load={catalogApi.amenities} keyOf="id"
          save={(id, f) => adminApi.saveAmenity(id, { name: f.name, code: f.code, icon: f.icon, is_filterable: !!f.is_filterable })}
          remove={adminApi.deleteAmenity} blank={{ name: "", code: "", icon: "", is_filterable: true }}
          columns={(a) => <><span className="font-semibold">{a.name}</span> <span className="text-muted">· {a.code}</span></>}
          fields={[["name", "Name"], ["code", "Code (lowercase-with-dashes)"], ["icon", "Icon name (optional)"], ["is_filterable", "Show as search filter", "checkbox"]]} />
        <FaqEditor />
      </div>
    </>
  );
}
