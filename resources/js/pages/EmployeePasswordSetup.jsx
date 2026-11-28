import { ArrowRight, CircleCheck, LoaderCircle, Save, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Brand from "../components/Brand";
import api, { initializeSanctumSession } from "../lib/api";
import { notify, notifyApiError, validationErrors, validationMessage } from "../lib/notifications";

const invalidMessage = "This invitation link is invalid or expired.";

export default function EmployeePasswordSetup() {
    const { hash } = useLocation();
    const token = new URLSearchParams(hash.slice(1)).get("token");
    const invalidLink = !token || token.length !== 64;
    const [saving, setSaving] = useState(false);
    const [complete, setComplete] = useState(false);
    const [rejectedToken, setRejectedToken] = useState(null);
    const [errors, setErrors] = useState({});

    async function setPassword(event) {
        event.preventDefault();
        if (saving) return;
        const data = Object.fromEntries(new FormData(event.currentTarget));
        if (data.password !== data.password_confirmation) {
            setErrors({ password_confirmation: ["The passwords must match."] });
            notify.error(validationMessage);
            return;
        }

        setSaving(true);
        setErrors({});
        try {
            await initializeSanctumSession();
            await api.post("/api/employee-invitations/complete", { ...data, token });
            setComplete(true);
            notify.success("Password set successfully.");
        } catch (error) {
            const fields = validationErrors(error);
            setErrors(fields);
            if (fields.token) setRejectedToken(token);
            notifyApiError(error, "Unable to set your password. Please try again.", {
                invalid: fields.token ? invalidMessage : validationMessage,
            });
        } finally {
            setSaving(false);
        }
    }

    return (
        <main dir="ltr" className="grid min-h-dvh place-items-center bg-slate-50 px-4 py-8 text-slate-900">
            <section className="fd-card w-full max-w-md p-6 sm:p-8">
                <Brand compact />
                <h1 className="mt-6 text-2xl font-bold tracking-tight text-flow-navy">Set up your password</h1>
                {complete ? (
                    <p role="status" className="mt-4 flex items-center gap-2 text-sm text-emerald-800"><CircleCheck size={18} className="shrink-0" aria-hidden="true" /> Your account is ready. Sign in to continue.</p>
                ) : invalidLink || rejectedToken === token ? (
                    <p role="alert" className="mt-4 flex items-start gap-2 text-sm text-red-700"><TriangleAlert size={18} className="shrink-0" aria-hidden="true" /> This invitation link is invalid or expired. Ask your administrator for a new link.</p>
                ) : (
                    <form onSubmit={setPassword} aria-busy={saving} className="mt-5">
                        <fieldset disabled={saving} className="space-y-4">
                            <p className="text-sm text-slate-600">Use at least 8 characters.</p>
                            {[["password", "New password"], ["password_confirmation", "Confirm password"]].map(([name, label]) => (
                                <div key={name}>
                                    <label htmlFor={name} className="text-sm font-medium">{label}</label>
                                    <input id={name} name={name} type="password" autoComplete="new-password" required minLength={8} maxLength={72}
                                        aria-invalid={Boolean(errors[name])}
                                        aria-describedby={errors[name] ? `${name}-error` : undefined}
                                        className="fd-input mt-1.5" />
                                    {errors[name] && <p id={`${name}-error`} className="mt-1 text-sm text-red-700">{errors[name][0]}</p>}
                                </div>
                            ))}
                            <button type="submit" className="fd-button fd-primary">
                                {saving ? <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
                                {saving ? "Saving…" : "Set Password"}
                            </button>
                        </fieldset>
                    </form>
                )}
                <Link to="/login" className="fd-button fd-secondary mt-5"><ArrowRight size={16} aria-hidden="true" /> Go to sign in</Link>
            </section>
        </main>
    );
}
