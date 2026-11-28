import { ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { notify, notifyApiError, validationErrors, validationMessage } from "../lib/notifications";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import Brand from "../components/Brand";
import { LoadingScreen } from "../components/ProtectedRoute";
import { useAuth } from "../context/AuthContext";

function roleDestination(user) {
    return user.role === "admin" ? "/admin/dashboard" : "/employee/dashboard";
}

function permittedDestination(user, from) {
    const fallback = roleDestination(user);
    if (typeof from !== "string" || !from.startsWith("/") || from.startsWith("//")) {
        return fallback;
    }
    const prefix = user.role === "admin" ? "/admin/" : "/employee/";
    return from.startsWith(prefix) ? from : fallback;
}



export default function LoginPage() {
    const { user, loading, login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();
        if (submitting) return;
        const nextErrors = {};
        if (!email.trim()) nextErrors.email = "Email address is required.";
        else if (!/^\S+@\S+\.\S+$/.test(email.trim())) nextErrors.email = "Enter a valid email address.";
        if (!password) nextErrors.password = "Password is required.";
        setErrors(nextErrors);
        if (Object.keys(nextErrors).length) {
            notify.error(validationMessage);
            return;
        }

        setSubmitting(true);
        try {
            const authenticatedUser = await login(email.trim(), password);
            notify.success("Signed in successfully.");
            navigate(permittedDestination(authenticatedUser, location.state?.from), { replace: true });
        } catch (error) {
            const fields = validationErrors(error);
            const emailError = fields.email?.[0];
            const translations = {
                "تم تجاوز عدد محاولات تسجيل الدخول المسموح بها.": "Too many sign-in attempts. Please wait and try again.",
                "بيانات تسجيل الدخول غير صحيحة أو الحساب غير نشط.": "The sign-in details are incorrect or the account is inactive.",
            };
            if (translations[emailError]) fields.email = [translations[emailError]];
            setErrors(fields);
            notifyApiError(error, "Unable to sign in. Please try again.", {
                invalid: "Unable to sign in. Check your sign-in details.",
                unauthenticated: "Unable to sign in. Check your sign-in details.",
            });
        } finally {
            setSubmitting(false);
        }
    }

    if (loading) return <LoadingScreen />;
    if (user) return <Navigate to={permittedDestination(user, location.state?.from)} replace />;

    const PasswordIcon = showPassword ? EyeOff : Eye;

    return (
        <main dir="ltr" className="grid min-h-dvh place-items-center bg-slate-50 px-4 py-8 text-slate-900">
            <section aria-labelledby="sign-in-title" className="fd-card w-full max-w-md p-6 sm:p-8">
                <Brand compact />
                <h1 id="sign-in-title" className="mt-6 text-2xl font-bold tracking-tight text-flow-navy">Sign in to FlowDesk</h1>
                <p className="mt-2 text-sm leading-6 text-slate-600">Use your work email to access your workspace.</p>

                <form onSubmit={handleSubmit} noValidate aria-busy={submitting} className="mt-6 space-y-4">
                    <div>
                        <label htmlFor="email" className="mb-1.5 block text-sm font-semibold">Email address</label>
                        <input id="email" name="email" type="email" autoComplete="email" required
                            value={email} onChange={(event) => setEmail(event.target.value)} disabled={submitting}
                            aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined}
                            className="fd-input" placeholder="name@company.com" />
                        {errors.email && <p id="email-error" className="mt-1.5 text-sm text-red-700">{[errors.email].flat()[0]}</p>}
                    </div>
                    <div>
                        <label htmlFor="password" className="mb-1.5 block text-sm font-semibold">Password</label>
                        <div className="relative">
                            <input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required
                                value={password} onChange={(event) => setPassword(event.target.value)} disabled={submitting}
                                aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? "password-error" : undefined}
                                className="fd-input pr-12" />
                            <button type="button" onClick={() => setShowPassword((value) => !value)} disabled={submitting}
                                aria-label={showPassword ? "Hide password" : "Show password"}
                                className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-slate-600 hover:text-indigo-800 focus-visible:outline-2 focus-visible:outline-flow-purple">
                                <PasswordIcon size={18} aria-hidden="true" />
                            </button>
                        </div>
                        {errors.password && <p id="password-error" className="mt-1.5 text-sm text-red-700">{[errors.password].flat()[0]}</p>}
                    </div>
                    <button type="submit" disabled={submitting} className="fd-button fd-primary w-full">
                        {submitting ? <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" /> : <ArrowRight size={16} aria-hidden="true" />}
                        {submitting ? "Signing in…" : "Sign in"}
                    </button>
                </form>
            </section>
        </main>
    );
}
