// Template legal text. Have a lawyer review and adapt it (Rwandan law, Law No. 058/2021 on
// personal data protection, and the laws of your target markets, e.g. GDPR) before launch.

function LegalPage({ title, updated, sections }) {
  return (
    <div className="container-x max-w-3xl py-12">
      <p className="eyebrow">Legal</p>
      <h1 className="mt-2 text-4xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-muted">Last updated: {updated}</p>
      <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        This is template text for development. It must be reviewed by a qualified lawyer before the platform goes live.
      </div>
      <div className="mt-10 space-y-8">
        {sections.map(([h, body]) => (
          <section key={h}>
            <h2 className="text-xl font-semibold">{h}</h2>
            <p className="mt-2 whitespace-pre-line leading-relaxed text-ink/80">{body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}

export function Terms() {
  return (
    <LegalPage title="Terms and Conditions" updated="December 2026" sections={[
      ["1. Who we are", "Rwanda Stayfinder operates an online platform that lets travellers discover accommodation in Rwanda and send booking requests or instant bookings to accommodation providers. Unless stated otherwise, the accommodation contract is between you and the property."],
      ["2. Booking requests and instant bookings", "A booking request is not a confirmed reservation. It becomes confirmed only when the property or an authorised Rwanda Stayfinder administrator accepts it, and you will be notified. Properties offering instant booking confirm automatically when rooms are available."],
      ["3. Prices and currency", "Prices are set by each property in the currency shown. Amounts displayed in another currency are indicative conversions. Taxes and fees are shown where the property has provided them. Listings marked 'Demo' are sample data and cannot be booked as real stays."],
      ["4. Payment", "In the current version, no payment is taken on the website. The property will tell you how and when to pay."],
      ["5. Cancellations", "Cancellation terms are set by each property and shown on its page. Pending requests can be cancelled from your dashboard at any time. Cancellation of a confirmed booking is processed by the property under its policy."],
      ["6. Your responsibilities", "Provide accurate information, use the platform lawfully, and respect property rules. Reviews must describe your genuine experience."],
      ["7. Property providers", "Providers must list accurate information, keep availability and prices up to date, hold the necessary licences, and honour confirmed bookings. All listings are reviewed before publication and may be suspended."],
      ["8. Liability", "We work to keep information accurate but do not guarantee the services provided by properties. Nothing in these terms limits liability that cannot be limited by law."],
      ["9. Governing law", "These terms are governed by the laws of the Republic of Rwanda."],
      ["10. Contact", "Questions about these terms: hello@rwandastayfinder.com."],
    ]} />
  );
}

export function Privacy() {
  return (
    <LegalPage title="Privacy Policy" updated="December 2026" sections={[
      ["What we collect", "Account details (name, email, country, phone), booking details (dates, guests, special requests), messages you send us, and basic technical data such as IP address and browser type for security."],
      ["How we use it", "To create your account, send your booking to the property you choose, notify you about your bookings, answer enquiries, prevent fraud, and improve the platform. We send marketing emails only if you subscribe."],
      ["Who we share it with", "The property you book with receives the details needed to handle your stay. Service providers (hosting, email, and in future payment processors) process data on our behalf under contract. We do not sell your personal data."],
      ["Payments", "We never store card numbers or security codes. When online payment is enabled, card details are entered directly with the payment provider."],
      ["Retention", "We keep booking records for as long as required for accounting and legal purposes, and account data until you ask us to delete it."],
      ["Your rights", "You can access, correct or delete your personal data, and object to certain uses, by contacting hello@rwandastayfinder.com."],
      ["Security", "Passwords are hashed, connections are encrypted in production, and access to personal data is limited to authorised staff."],
      ["Contact", "Data protection questions: hello@rwandastayfinder.com."],
    ]} />
  );
}
