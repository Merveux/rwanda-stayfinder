import { useState } from "react";
import { Users } from "lucide-react";
import { Alert, EmptyState, ErrorState, PageLoader, Pagination } from "../../components/ui";
import { PageTitle } from "../../layouts/DashboardLayout";
import useFetch from "../../hooks/useFetch";
import { adminApi } from "../../services";
import { apiErrorMessage } from "../../utils/errors";
import { formatDate } from "../../utils/format";

export default function AdminUsers() {
  const [role, setRole] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState(null);
  const { data, loading, error, reload } = useFetch(() => adminApi.users({ role: role || undefined, q: q || undefined, page }), [role, q, page]);
  const act = async (fn) => { try { await fn(); reload(); } catch (e) { setMsg(apiErrorMessage(e)); } };

  return (
    <>
      <PageTitle title="Users" subtitle="Customers, property owners and administrators." />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="flex gap-2">{[["", "All"], ["customer", "Customers"], ["owner", "Owners"], ["admin", "Admins"]].map(([v, l]) => <button key={v} className={`chip ${role === v ? "chip-active" : ""}`} onClick={() => { setRole(v); setPage(1); }}>{l}</button>)}</div>
        <input type="search" className="input sm:ml-auto sm:w-64" placeholder="Search name or email" aria-label="Search users" onKeyDown={(e) => e.key === "Enter" && (setQ(e.currentTarget.value), setPage(1))} />
      </div>
      {msg && <Alert tone="error" className="mb-4">{msg}</Alert>}
      {loading ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : data.results.length ? (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-cream text-left text-xs uppercase tracking-wide text-muted"><tr><th className="p-3">Name</th><th className="p-3">Role</th><th className="p-3">Country</th><th className="p-3">Joined</th><th className="p-3">Status</th><th className="p-3" /></tr></thead>
              <tbody className="divide-y divide-line">
                {data.results.map((u) => (
                  <tr key={u.id}>
                    <td className="p-3"><p className="font-semibold">{u.full_name}</p><p className="text-xs text-muted">{u.email} · {u.phone}</p>{u.owner_profile && <p className="text-xs text-muted">{u.owner_profile.business_name}</p>}</td>
                    <td className="p-3 capitalize">{u.role}{u.owner_profile?.is_verified && <span className="ml-1 text-xs text-emerald-700">(verified)</span>}</td>
                    <td className="p-3">{u.country || "—"}</td>
                    <td className="p-3">{formatDate(u.date_joined)}</td>
                    <td className="p-3">{u.is_active ? <span className="text-emerald-700">Active</span> : <span className="text-red-700">Disabled</span>}</td>
                    <td className="p-3 text-right">
                      <div className="flex justify-end gap-2">
                        {u.role === "owner" && <button className="btn-outline py-1 text-xs" onClick={() => act(() => adminApi.verifyOwner(u.id, !u.owner_profile?.is_verified))}>{u.owner_profile?.is_verified ? "Unverify" : "Verify"}</button>}
                        <button className="btn-outline py-1 text-xs" onClick={() => act(() => adminApi.updateUser(u.id, { is_active: !u.is_active }))}>{u.is_active ? "Disable" : "Enable"}</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} count={data.count} onChange={setPage} />
        </>
      ) : <EmptyState icon={Users} title="No users found" />}
    </>
  );
}
