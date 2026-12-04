import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { PageLoader } from "../components/ui";

/**
 * role: undefined (any logged-in user) | "customer" | "owner" | "admin"
 * Note: this only controls the UI. The API enforces every permission server-side.
 */
export default function ProtectedRoute({ role }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  const allowed =
    !role ||
    (role === "admin" && user.is_platform_admin) ||
    (role === "owner" && (user.role === "owner" || user.is_platform_admin)) ||
    (role === "customer" && true);
  if (!allowed) return <Navigate to="/" replace />;
  return <Outlet />;
}
