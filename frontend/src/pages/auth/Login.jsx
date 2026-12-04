import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import AuthShell from "./AuthShell";
import { Alert, Field, Spinner } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { dashboardPathFor } from "../../components/Navbar";
import { apiErrorMessage } from "../../utils/errors";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm();

  const onSubmit = async ({ email, password }) => {
    setError("");
    try {
      const user = await login(email, password);
      navigate(location.state?.from || dashboardPathFor(user), { replace: true });
    } catch (err) {
      setError(err.response?.status === 401 ? "Incorrect email or password." : apiErrorMessage(err));
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Log in to manage your bookings.">
      {location.state?.message && <Alert tone="info" className="mb-5">{location.state.message}</Alert>}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <input id="email" type="email" autoComplete="email" className={`input ${errors.email ? "input-error" : ""}`}
            {...register("email", { required: "Enter your email." })} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message}>
          <div className="relative">
            <input id="password" type={show ? "text" : "password"} autoComplete="current-password" className={`input pr-11 ${errors.password ? "input-error" : ""}`}
              {...register("password", { required: "Enter your password." })} />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute inset-y-0 right-3 text-muted" aria-label={show ? "Hide password" : "Show password"}>
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <div className="text-right"><Link to="/forgot-password" className="text-sm font-medium text-forest hover:underline">Forgot password?</Link></div>
        {error && <Alert tone="error">{error}</Alert>}
        <button className="btn-primary w-full py-3" disabled={isSubmitting}>{isSubmitting && <Spinner className="h-4 w-4" />} Log in</button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">New to Rwanda Stayfinder? <Link to="/register" state={location.state} className="font-semibold text-forest hover:underline">Create an account</Link></p>
      <p className="mt-2 text-center text-sm text-muted">Property owner? <Link to="/list-your-property" className="font-semibold text-forest hover:underline">List your property</Link></p>
    </AuthShell>
  );
}
