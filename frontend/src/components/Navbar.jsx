import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Bell, ChevronDown, LayoutDashboard, LogOut, Menu, X } from "lucide-react";
import Logo from "./Logo";
import { useAuth } from "../context/AuthContext";
import { useCurrency } from "../context/CurrencyContext";
import { customerApi } from "../services";

const LINKS = [
  ["/", "Home"], ["/hotels", "Hotels"], ["/lodges", "Lodges"], ["/apartments", "Apartments"],
  ["/destinations", "Destinations"], ["/about", "About Us"], ["/contact", "Contact"],
];

export function dashboardPathFor(user) {
  if (!user) return "/login";
  if (user.is_platform_admin) return "/admin";
  if (user.role === "owner") return "/owner";
  return "/dashboard";
}

function CurrencyToggle() {
  const { display, setDisplay } = useCurrency();
  return (
    <div className="flex rounded-full border border-line bg-white p-0.5 text-xs font-semibold" role="group" aria-label="Display currency">
      {["USD", "RWF"].map((c) => (
        <button key={c} onClick={() => setDisplay(c)} aria-pressed={display === c}
          className={`rounded-full px-2.5 py-1 transition ${display === c ? "bg-forest text-white" : "text-muted hover:text-forest"}`}>{c}</button>
      ))}
    </div>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [unread, setUnread] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => { setOpen(false); setMenu(false); }, [location.pathname]);
  useEffect(() => {
    if (!user) return;
    customerApi.unreadCount().then((r) => setUnread(r.count)).catch(() => {});
  }, [user, location.pathname]);

  const linkCls = ({ isActive }) =>
    `rounded-full px-3 py-2 text-sm font-medium transition ${isActive ? "text-forest bg-forest-50" : "text-ink/80 hover:text-forest"}`;
  const dash = dashboardPathFor(user);
  const notifPath = user?.is_platform_admin ? "/admin/notifications" : user?.role === "owner" ? "/owner/notifications" : "/dashboard/notifications";

  const doLogout = async () => { await logout(); navigate("/"); };

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-cream/90 backdrop-blur">
      <div className="container-x flex h-18 items-center justify-between gap-4 py-3">
        <Logo />
        <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Main">
          {LINKS.map(([to, label]) => <NavLink key={to} to={to} end={to === "/"} className={linkCls}>{label}</NavLink>)}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <CurrencyToggle />
          {user ? (
            <>
              <Link to={notifPath} className="relative rounded-full p-2 text-ink/80 hover:bg-forest-50" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
                <Bell className="h-5 w-5" />
                {unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-ink">{unread}</span>}
              </Link>
              <div className="relative">
                <button onClick={() => setMenu((m) => !m)} className="btn-outline py-2" aria-expanded={menu} aria-haspopup="menu">
                  {user.full_name.split(" ")[0]} <ChevronDown className="h-4 w-4" />
                </button>
                {menu && (
                  <div className="card absolute right-0 mt-2 w-52 p-1.5 fade-in" role="menu">
                    <Link to={dash} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-cream" role="menuitem"><LayoutDashboard className="h-4 w-4" /> Dashboard</Link>
                    <button onClick={doLogout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-cream" role="menuitem"><LogOut className="h-4 w-4" /> Log out</button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-ghost py-2">Login</Link>
              <Link to="/register" className="btn-outline py-2">Register</Link>
            </>
          )}
          {(!user || user.role === "owner") && <Link to={user ? "/owner/properties/new" : "/list-your-property"} className="btn-gold py-2">List Your Property</Link>}
        </div>
        <button className="rounded-full p-2 lg:hidden" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu" aria-expanded={open}>
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>
      {/* tablet: show links row under the bar */}
      <nav className="hidden border-t border-line/60 lg:block xl:hidden" aria-label="Main">
        <div className="container-x flex gap-1 overflow-x-auto py-1.5">
          {LINKS.map(([to, label]) => <NavLink key={to} to={to} end={to === "/"} className={linkCls}>{label}</NavLink>)}
        </div>
      </nav>
      {open && (
        <div className="border-t border-line bg-cream lg:hidden fade-in">
          <nav className="container-x flex flex-col gap-1 py-4" aria-label="Mobile">
            {LINKS.map(([to, label]) => <NavLink key={to} to={to} end={to === "/"} className={linkCls}>{label}</NavLink>)}
            <div className="my-2 flex items-center justify-between"><span className="text-sm text-muted">Currency</span><CurrencyToggle /></div>
            {user ? (
              <>
                <Link to={dash} className="btn-outline">Dashboard</Link>
                <Link to={notifPath} className="btn-ghost">Notifications {unread > 0 && `(${unread})`}</Link>
                <button onClick={doLogout} className="btn-ghost">Log out</button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link to="/login" className="btn-outline">Login</Link>
                <Link to="/register" className="btn-primary">Register</Link>
              </div>
            )}
            {(!user || user.role === "owner") && <Link to={user ? "/owner/properties/new" : "/list-your-property"} className="btn-gold mt-1">List Your Property</Link>}
          </nav>
        </div>
      )}
    </header>
  );
}
