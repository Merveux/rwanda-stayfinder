import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/** Sidebar dashboard shell. `items` = [{ to, label, icon, end }] */
export default function DashboardLayout({ title, items }) {
  const { user } = useAuth();
  return (
    <div className="container-x py-8 lg:py-12">
      <div className="grid gap-8 lg:grid-cols-[250px_1fr]">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="card p-4">
            <p className="eyebrow">{title}</p>
            <p className="mt-1 truncate font-display text-lg font-semibold">{user?.full_name}</p>
            <p className="truncate text-xs text-muted">{user?.email}</p>
            <nav className="mt-4 flex gap-1 overflow-x-auto lg:flex-col" aria-label={`${title} navigation`}>
              {items.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end}
                  className={({ isActive }) => `flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition ${isActive ? "bg-forest text-white" : "text-ink/80 hover:bg-cream"}`}>
                  {Icon && <Icon className="h-4 w-4" />} {label}
                </NavLink>
              ))}
            </nav>
          </div>
        </aside>
        <section className="min-w-0 fade-in"><Outlet /></section>
      </div>
    </div>
  );
}

export function PageTitle({ title, subtitle, action }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-3xl font-semibold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
