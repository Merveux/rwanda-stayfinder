const IMG = "https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=1400&q=80";

export default function AuthShell({ title, subtitle, children, aside }) {
  return (
    <div className="container-x py-10 lg:py-16">
      <div className="card grid overflow-hidden lg:grid-cols-2">
        <div className="p-6 sm:p-10 lg:p-12">
          <h1 className="text-3xl font-semibold">{title}</h1>
          {subtitle && <p className="mt-2 text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
        <div className="relative hidden min-h-[520px] lg:block">
          <img src={IMG} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/50 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-10 text-white">
            {aside || (
              <>
                <p className="eyebrow !text-gold">Rwanda Stayfinder</p>
                <p className="mt-2 font-display text-3xl font-semibold">Plan your stay before you arrive.</p>
                <p className="mt-2 text-white/80">Save favourites, send booking requests and track every reservation in one place.</p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
