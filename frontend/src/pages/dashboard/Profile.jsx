import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert, Field, Spinner } from "../../components/ui";
import { PageTitle } from "../../layouts/DashboardLayout";
import { useAuth } from "../../context/AuthContext";
import { authApi } from "../../services";
import { apiErrorMessage, applyFieldErrors } from "../../utils/errors";
import { COUNTRIES } from "../../utils/countries";

function PersonalInfo({ owner }) {
  const { user, setUser } = useAuth();
  const [msg, setMsg] = useState(null);
  const op = user.owner_profile || {};
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      full_name: user.full_name, phone: user.phone, country: user.country,
      preferred_currency: user.customer_profile?.preferred_currency || "USD",
      business_name: op.business_name || "", business_phone: op.business_phone || "", business_email: op.business_email || "", address: op.address || "", tin_number: op.tin_number || "",
    },
  });
  const onSubmit = async (v) => {
    setMsg(null);
    const payload = { full_name: v.full_name, phone: v.phone, country: v.country };
    if (owner) payload.owner_profile = { business_name: v.business_name, business_phone: v.business_phone, business_email: v.business_email, address: v.address, tin_number: v.tin_number };
    else payload.customer_profile = { country_of_residence: v.country, phone: v.phone, preferred_currency: v.preferred_currency };
    try { setUser(await authApi.updateMe(payload)); setMsg({ tone: "success", text: "Profile updated." }); }
    catch (e) { setMsg({ tone: "error", text: apiErrorMessage(e) }); }
  };
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-6">
      <h2 className="text-xl font-semibold">Personal information</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="p-name" error={errors.full_name?.message}><input id="p-name" className="input" {...register("full_name", { required: "Required" })} /></Field>
        <Field label="Email" htmlFor="p-email" hint="Contact us to change your email."><input id="p-email" className="input bg-cream" value={user.email} disabled /></Field>
        <Field label="Phone with country code" htmlFor="p-phone" error={errors.phone?.message}><input id="p-phone" className="input" {...register("phone", { pattern: { value: /^\+[1-9]\d{6,14}$/, message: "Use international format." } })} /></Field>
        <Field label="Country of residence" htmlFor="p-country">
          <input id="p-country" list="p-countries" className="input" {...register("country")} />
          <datalist id="p-countries">{COUNTRIES.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        {!owner && (
          <Field label="Preferred currency" htmlFor="p-cur">
            <select id="p-cur" className="input" {...register("preferred_currency")}><option>USD</option><option>RWF</option></select>
          </Field>
        )}
      </div>
      {owner && (
        <>
          <h3 className="pt-2 font-sans text-base font-semibold">Business contact details</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business name" htmlFor="b-name"><input id="b-name" className="input" {...register("business_name")} /></Field>
            <Field label="Business phone" htmlFor="b-phone"><input id="b-phone" className="input" {...register("business_phone")} /></Field>
            <Field label="Business email" htmlFor="b-email"><input id="b-email" type="email" className="input" {...register("business_email")} /></Field>
            <Field label="TIN / registration number" htmlFor="b-tin"><input id="b-tin" className="input" {...register("tin_number")} /></Field>
            <div className="sm:col-span-2"><Field label="Address" htmlFor="b-addr"><input id="b-addr" className="input" {...register("address")} /></Field></div>
          </div>
          <p className="text-xs text-muted">Verification status: {op.is_verified ? "Verified by Rwanda Stayfinder" : "Not yet verified"}</p>
        </>
      )}
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <button className="btn-primary" disabled={isSubmitting}>{isSubmitting && <Spinner className="h-4 w-4" />} Save changes</button>
    </form>
  );
}

function ChangePassword() {
  const [msg, setMsg] = useState(null);
  const { register, handleSubmit, watch, reset, setError, formState: { errors, isSubmitting } } = useForm();
  const onSubmit = async (v) => {
    setMsg(null);
    try { await authApi.changePassword(v); reset(); setMsg({ tone: "success", text: "Password changed." }); }
    catch (e) { if (!applyFieldErrors(e, setError)) setMsg({ tone: "error", text: apiErrorMessage(e) }); }
  };
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-6">
      <h2 className="text-xl font-semibold">Change password</h2>
      <Field label="Current password" htmlFor="cp0" error={errors.current_password?.message}><input id="cp0" type="password" autoComplete="current-password" className="input" {...register("current_password", { required: "Required" })} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="New password" htmlFor="cp1" error={errors.new_password?.message}><input id="cp1" type="password" autoComplete="new-password" className="input" {...register("new_password", { required: "Required", minLength: { value: 8, message: "At least 8 characters." } })} /></Field>
        <Field label="Confirm new password" htmlFor="cp2" error={errors.confirm_password?.message}><input id="cp2" type="password" autoComplete="new-password" className="input" {...register("confirm_password", { validate: (x) => x === watch("new_password") || "Passwords do not match." })} /></Field>
      </div>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <button className="btn-primary" disabled={isSubmitting}>{isSubmitting && <Spinner className="h-4 w-4" />} Update password</button>
    </form>
  );
}

export default function Profile({ owner = false }) {
  return (
    <>
      <PageTitle title={owner ? "Profile & contact details" : "Profile & password"} />
      <div className="space-y-6"><PersonalInfo owner={owner} /><ChangePassword /></div>
    </>
  );
}
