import { LoaderCircle } from "lucide-react";
import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { notify } from "../lib/notifications";

export function LoadingScreen() {
    return (
        <div className="grid min-h-screen place-items-center bg-slate-50">
            <div
                className="flex items-center gap-3 text-sm font-medium text-slate-600"
                role="status"
            >
                <LoaderCircle size={20} className="text-indigo-800 motion-safe:animate-spin" aria-hidden="true" />
                Restoring your session...
            </div>
        </div>
    );
}

export function ProtectedRoute({ allowedRoles }) {
    const { user, loading } = useAuth();
    const location = useLocation();

    const accessDenied = Boolean(user && allowedRoles && !allowedRoles.includes(user.role));

    useEffect(() => {
        if (accessDenied) notify.error("Access denied. You do not have permission to do this.");
    }, [accessDenied]);

    if (loading) return <LoadingScreen />;
    if (!user)
        return (
            <Navigate to="/login" replace state={{ from: location.pathname }} />
        );
    if (accessDenied) {
        const destination =
            user.role === "admin" ? "/admin/dashboard" : "/employee/dashboard";
        return <Navigate to={destination} replace />;
    }

    return <Outlet />;
}
