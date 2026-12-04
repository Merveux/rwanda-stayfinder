import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import AuthShell from "./AuthShell";
import { Alert, Field, Spinner } from "../../components/ui";
import { authApi } from "../../services";
import { apiErrorMessage } from "../../utils/errors";

export default function ForgotPassword() {
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm();

  const onSubmit = async ({ email }) => {
    setError("");
    try { setDone((await authApi.forgotPassword(email)).detail); } catch (err) { setError(apiErrorMessage(err)); }
  };

  return (
    <AuthShell title="Forgot your password?" subtitle="Enter your email and we'll send you a link to reset it.">
      {done ? (
        <Alert tone="success">{done} Check your inbox (and spam folder).</Alert>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Field label="Email" htmlFor="email" error={errors.email?.message}>
            <input id="email" type="email" className={`input ${errors.email ? "input-error" : ""}`} {...register("email", { required: "Enter your email." })} />
          </Field>
          {error && <Alert tone="error">{error}</Alert>}
          <button className="btn-primary w-full py-3" disabled={isSubmitting}>{isSubmitting && <Spinner className="h-4 w-4" />} Send reset link</button>
        </form>
      )}
      <p className="mt-6 text-center text-sm"><Link to="/login" className="font-semibold text-forest hover:underline">Back to login</Link></p>
    </AuthShell>
  );
}
