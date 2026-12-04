import { useState } from "react";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router-dom";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { Alert, Field, Spinner } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { catalogApi } from "../services";
import { apiErrorMessage, applyFieldErrors } from "../utils/errors";

export default function Contact() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const propertyName = params.get("name");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const { register, handleSubmit, reset, setError: setFieldError, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      name: user?.full_name || "", email: user?.email || "", phone: user?.phone || "",
      subject: propertyName ? `Enquiry about ${propertyName}` : "", message: "",
    },
  });

  const onSubmit = async (values) => {
    setError("");
    try {
      await catalogApi.contact({ ...values, property: params.get("property") || null });
      setSent(true);
      reset();
    } catch (err) {
      if (!applyFieldErrors(err, setFieldError)) setError(apiErrorMessage(err));
    }
  };

  return (
    <div className="container-x py-12">
      <p className="eyebrow">Contact us</p>
      <h1 className="mt-2 text-4xl font-semibold sm:text-5xl">We're here to help</h1>
      <p className="mt-3 max-w-2xl text-muted">Questions about a property, your booking, or listing your accommodation? Send us a message and our team will reply by email.</p>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_340px]">
        <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-6 sm:p-8" noValidate>
          {sent && <Alert tone="success">Thank you — your message has been received. We usually reply within one business day.</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your name" htmlFor="c-name" error={errors.name?.message} required>
              <input id="c-name" className="input" {...register("name", { required: "Enter your name." })} />
            </Field>
            <Field label="Email" htmlFor="c-email" error={errors.email?.message} required>
              <input id="c-email" type="email" className="input" {...register("email", { required: "Enter your email.", pattern: { value: /^\S+@\S+\.\S+$/, message: "Enter a valid email." } })} />
            </Field>
            <Field label="Phone (optional)" htmlFor="c-phone"><input id="c-phone" type="tel" className="input" {...register("phone")} /></Field>
            <Field label="Subject" htmlFor="c-subject" error={errors.subject?.message} required>
              <input id="c-subject" className="input" {...register("subject", { required: "Add a subject." })} />
            </Field>
          </div>
          <Field label="Message" htmlFor="c-msg" error={errors.message?.message} required>
            <textarea id="c-msg" rows={6} className="input" {...register("message", { required: "Write your message.", minLength: { value: 10, message: "Please add a little more detail." } })} />
          </Field>
          {error && <Alert tone="error">{error}</Alert>}
          <button className="btn-primary" disabled={isSubmitting}>{isSubmitting && <Spinner className="h-4 w-4" />} Send message</button>
        </form>
        <aside className="card h-fit space-y-5 p-6 text-sm">
          <p className="flex gap-3"><MapPin className="h-5 w-5 text-gold-600" /> Kigali, Rwanda</p>
          <p className="flex gap-3"><Mail className="h-5 w-5 text-gold-600" /> hello@rwandastayfinder.com</p>
          <p className="flex gap-3"><Phone className="h-5 w-5 text-gold-600" /> +250 700 000 000</p>
          <p className="flex gap-3"><Clock className="h-5 w-5 text-gold-600" /> Mon–Fri, 08:00–18:00 (Kigali time, UTC+2)</p>
          <p className="text-xs text-muted">Replace these placeholder contact details with your business details before launch.</p>
        </aside>
      </div>
    </div>
  );
}
