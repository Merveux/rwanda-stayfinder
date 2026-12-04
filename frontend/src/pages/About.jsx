import { Link } from "react-router-dom";
import { Handshake, Leaf, ShieldCheck, Sparkles } from "lucide-react";

const VALUES = [
  [ShieldCheck, "Honest information", "We label demo content clearly, show only verified reviews, and never present a request as confirmed until the property accepts it."],
  [Handshake, "Fair to providers", "Hotels, lodges and apartments keep control of their rooms, prices and every booking decision."],
  [Leaf, "Responsible travel", "We highlight Rwanda's conservation story and encourage stays that support local communities."],
  [Sparkles, "Built for travellers abroad", "English-first, USD pricing, international phone numbers and clear policies for planning from home."],
];

export default function About() {
  return (
    <div>
      <section className="bg-forest py-20 text-white">
        <div className="container-x max-w-4xl">
          <p className="eyebrow !text-gold">About us</p>
          <h1 className="mt-3 text-4xl font-semibold sm:text-5xl">Connecting travellers with Rwanda's best places to stay</h1>
          <p className="mt-5 text-lg text-white/80">
            Rwanda Stayfinder is an online accommodation discovery and booking platform. We help international travellers find,
            compare and request hotels, lodges, apartments, resorts and guesthouses across Rwanda while they are still at home.
          </p>
        </div>
      </section>
      <section className="container-x max-w-5xl py-16">
        <div className="grid gap-10 md:grid-cols-2">
          <div>
            <h2 className="text-3xl font-semibold">Why we exist</h2>
            <p className="mt-4 text-ink/80">Planning a trip to Rwanda from Europe, the Americas or Asia often means scattered websites, slow emails and uncertainty about what is really available. We bring properties together in one place with consistent information, so you can decide with confidence.</p>
            <p className="mt-4 text-ink/80">For accommodation providers, we offer a simple way to reach travellers before they arrive, while keeping full control over pricing and availability.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {VALUES.map(([Icon, t, d]) => (
              <div key={t} className="card p-5">
                <Icon className="h-6 w-6 text-gold-600" />
                <h3 className="mt-3 font-sans text-base font-semibold">{t}</h3>
                <p className="mt-1 text-sm text-muted">{d}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-14 flex flex-wrap gap-3">
          <Link to="/search" className="btn-primary">Find accommodation</Link>
          <Link to="/list-your-property" className="btn-outline">List your property</Link>
        </div>
      </section>
    </div>
  );
}
