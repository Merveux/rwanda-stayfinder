import { useState } from "react";
import { Link } from "react-router-dom";
import { Facebook, Instagram, Linkedin, Mail, MapPin, Phone, Twitter } from "lucide-react";
import Logo from "./Logo";
import { catalogApi } from "../services";
import { apiErrorMessage } from "../utils/errors";
import { Spinner } from "./ui";

function Newsletter() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState({ busy: false, msg: "", ok: false });
  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, msg: "", ok: false });
    try {
      const r = await catalogApi.newsletter(email);
      setState({ busy: false, msg: r.detail, ok: true });
      setEmail("");
    } catch (err) {
      setState({ busy: false, msg: apiErrorMessage(err), ok: false });
    }
  };
  return (
    <form onSubmit={submit} className="mt-4">
      <label htmlFor="newsletter" className="sr-only">Email address</label>
      <div className="flex gap-2">
        <input id="newsletter" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com" className="input border-white/20 bg-white/10 text-white placeholder:text-white/50" />
        <button className="btn-gold shrink-0" disabled={state.busy}>{state.busy ? <Spinner className="h-4 w-4" /> : "Subscribe"}</button>
      </div>
      {state.msg && <p className={`mt-2 text-xs ${state.ok ? "text-gold" : "text-red-300"}`}>{state.msg}</p>}
    </form>
  );
}

export default function Footer() {
  const col = "space-y-2.5 text-sm text-white/70";
  const a = "hover:text-gold transition";
  return (
    <footer className="mt-24 bg-forest text-white">
      <div className="container-x grid gap-10 py-16 md:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Logo light />
          <p className="mt-4 max-w-sm text-sm text-white/70">
            Rwanda Stayfinder helps international travellers discover, compare and request accommodation across Rwanda before they arrive.
          </p>
          <p className="mt-6 font-semibold">Travel news and new stays</p>
          <Newsletter />
        </div>
        <div>
          <h3 className="mb-4 font-sans text-sm font-semibold uppercase tracking-wider text-gold">Explore</h3>
          <ul className={col}>
            <li><Link className={a} to="/hotels">Hotels</Link></li>
            <li><Link className={a} to="/lodges">Lodges</Link></li>
            <li><Link className={a} to="/apartments">Apartments</Link></li>
            <li><Link className={a} to="/resorts">Resorts</Link></li>
            <li><Link className={a} to="/destinations">Destinations</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-4 font-sans text-sm font-semibold uppercase tracking-wider text-gold">Company</h3>
          <ul className={col}>
            <li><Link className={a} to="/about">About Us</Link></li>
            <li><Link className={a} to="/faq">FAQ</Link></li>
            <li><Link className={a} to="/contact">Contact</Link></li>
            <li><Link className={a} to="/list-your-property">List Your Property</Link></li>
            <li><Link className={a} to="/terms">Terms &amp; Conditions</Link></li>
            <li><Link className={a} to="/privacy">Privacy Policy</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-4 font-sans text-sm font-semibold uppercase tracking-wider text-gold">Contact</h3>
          <ul className={col}>
            <li className="flex gap-2"><MapPin className="h-4 w-4 shrink-0 text-gold" /> Kigali, Rwanda</li>
            <li className="flex gap-2"><Mail className="h-4 w-4 shrink-0 text-gold" /> <a className={a} href="mailto:hello@rwandastayfinder.com">hello@rwandastayfinder.com</a></li>
            <li className="flex gap-2"><Phone className="h-4 w-4 shrink-0 text-gold" /> +250 700 000 000</li>
          </ul>
          <div className="mt-5 flex gap-3">
            {[Facebook, Instagram, Twitter, Linkedin].map((Icon, i) => (
              <a key={i} href="#" className="rounded-full bg-white/10 p-2 transition hover:bg-gold hover:text-ink" aria-label="Social media (add your link)"><Icon className="h-4 w-4" /></a>
            ))}
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col gap-2 py-5 text-xs text-white/60 sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} Rwanda Stayfinder. All rights reserved.</p>
          <p>Listings marked "Demo" are sample data for demonstration only.</p>
        </div>
      </div>
    </footer>
  );
}
