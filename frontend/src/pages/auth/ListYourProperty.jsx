import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { BadgeCheck } from "lucide-react";
import AuthShell from "./AuthShell";
import RegisterFields from "./RegisterFields";
import { Alert, Field, Spinner } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { apiErrorMessage, applyFieldErrors } from "../../utils/errors";

export default function ListYourProperty() {
  const { registerOwner, user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const { register, handleSubmit, watch, setError: setFieldError, formState: { errors, isSubmitting } } = useForm();

  if (user?.role === "owner") return <Navigate to="/owner/properties/new" replace />;

  const onSubmit = async (values) => {
    setError("");
    try {
      await registerOwner(values);
      navigate("/owner/properties/new", { replace: true });
    } catch (err) {
      if (!applyFieldErrors(err, setFieldError)) setError(apiErrorMessage(err));
    }
  };

  const aside = (
    <>
      <p className="eyebrow !text-gold">For hotels, lodges & apartments</p>
      <p className="mt-2 font-display text-3xl font-semibold">Reach international travellers planning their Rwanda trip.</p>
      <ul className="mt-4 space-y-2 text-white/85">
        {["Create your listing for free", "Add photos, rooms and nightly prices", "Accept or decline every request", "Every listing is reviewed before going live"].map((t) => (
          <li key={t} className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-gold" /> {t}</li>
        ))}
      </ul>
    </>
  );

  return (
    <AuthShell title="List your property" subtitle="Create a property-provider account. You'll add your property right after." aside={aside}>
      {user && <Alert tone="warning" className="mb-5">You're logged in as a customer. Log out first to create a separate property-owner account.</Alert>}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Business / property name" htmlFor="business_name" error={errors.business_name?.message} required>
          <input id="business_name" className={`input ${errors.business_name ? "input-error" : ""}`} {...register("business_name", { required: "Enter your business name." })} />
        </Field>
        <RegisterFields register={register} errors={errors} watch={watch} />
        <Field label="Business address" htmlFor="address" hint="Optional">
          <input id="address" className="input" {...register("address")} />
        </Field>
        {error && <Alert tone="error">{error}</Alert>}
        <button className="btn-gold w-full py-3" disabled={isSubmitting || !!user}>{isSubmitting && <Spinner className="h-4 w-4" />} Create owner account</button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">Already have an owner account? <Link to="/login" className="font-semibold text-forest hover:underline">Log in</Link></p>
    </AuthShell>
  );
}
