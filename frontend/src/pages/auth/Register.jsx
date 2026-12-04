import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthShell from "./AuthShell";
import RegisterFields from "./RegisterFields";
import { Alert, Spinner } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { apiErrorMessage, applyFieldErrors } from "../../utils/errors";

export default function Register() {
  const { register: signUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState("");
  const { register, handleSubmit, watch, setError: setFieldError, formState: { errors, isSubmitting } } = useForm();

  const onSubmit = async (values) => {
    setError("");
    try {
      await signUp(values);
      navigate(location.state?.from || "/dashboard", { replace: true });
    } catch (err) {
      if (!applyFieldErrors(err, setFieldError)) setError(apiErrorMessage(err));
    }
  };

  return (
    <AuthShell title="Create your account" subtitle="Register from anywhere in the world to request and track bookings.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <RegisterFields register={register} errors={errors} watch={watch} />
        <p className="text-xs text-muted">By creating an account you agree to our <Link to="/terms" className="underline">Terms</Link> and <Link to="/privacy" className="underline">Privacy Policy</Link>.</p>
        {error && <Alert tone="error">{error}</Alert>}
        <button className="btn-primary w-full py-3" disabled={isSubmitting}>{isSubmitting && <Spinner className="h-4 w-4" />} Create account</button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">Already registered? <Link to="/login" state={location.state} className="font-semibold text-forest hover:underline">Log in</Link></p>
    </AuthShell>
  );
}
