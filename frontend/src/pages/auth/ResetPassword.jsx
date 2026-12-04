import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useParams } from "react-router-dom";
import AuthShell from "./AuthShell";
import { Alert, Field, Spinner } from "../../components/ui";
import { authApi } from "../../services";
import { apiErrorMessage } from "../../utils/errors";

export default function ResetPassword() {
  const { uid, token } = useParams();
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm();

  const onSubmit = async (v) => {
    setError("");
    try { await authApi.resetPassword({ uid, token, ...v }); setDone(true); } catch (err) { setError(apiErrorMessage(err)); }
  };

  return (
    <AuthShell title="Choose a new password">
      {done ? (
        <>
          <Alert tone="success">Your password has been reset.</Alert>
          <Link to="/login" className="btn-primary mt-6 w-full">Log in</Link>
        </>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Field label="New password" htmlFor="np" error={errors.new_password?.message}>
            <input id="np" type="password" autoComplete="new-password" className="input" {...register("new_password", { required: "Choose a password.", minLength: { value: 8, message: "Use at least 8 characters." } })} />
          </Field>
          <Field label="Confirm new password" htmlFor="cp" error={errors.confirm_password?.message}>
            <input id="cp" type="password" autoComplete="new-password" className="input" {...register("confirm_password", { validate: (v) => v === watch("new_password") || "Passwords do not match." })} />
          </Field>
          {error && <Alert tone="error">{error}</Alert>}
          <button className="btn-primary w-full py-3" disabled={isSubmitting}>{isSubmitting && <Spinner className="h-4 w-4" />} Reset password</button>
        </form>
      )}
    </AuthShell>
  );
}
