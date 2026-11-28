import { LoaderCircle, Save } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { initializeSanctumSession } from "../lib/api";
import { notify, notifyApiError, validationErrors } from "../lib/notifications";

const fields = [
    { name: "name", label: "Client name", autoComplete: "organization", required: true, maxLength: 255 },
    { name: "email", label: "Email", type: "email", autoComplete: "email", dir: "ltr", maxLength: 255 },
    { name: "phone", label: "Phone", type: "tel", autoComplete: "tel", dir: "ltr", maxLength: 32 },
];

export default function ClientForm({ client }) {
    const navigate = useNavigate();
    const submitting = useRef(false);
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState({});

    async function saveClient(event) {
        event.preventDefault();
        if (submitting.current) return;

        const form = new FormData(event.currentTarget);
        const name = form.get("name").trim();
        if (!name) {
            setErrors({ name: ["Enter the client name."] });
            return;
        }

        const values = {
            name,
            email: form.get("email").trim() || null,
            phone: form.get("phone").trim() || null,
        };
        submitting.current = true;
        setSaving(true);
        setErrors({});
        try {
            await initializeSanctumSession();
            const { data } = client
                ? await api.patch(`/api/clients/${client.id}`, values)
                : await api.post("/api/clients", values);
            notify.success(client ? "Client changes saved." : "Client added successfully.");
            navigate(`/admin/clients/${data.client.id}`, { replace: true });
        } catch (error) {
            const fields = validationErrors(error);
            if (Object.keys(fields).length) setErrors(fields);
            else notifyApiError(error, "Unable to save the client. Please try again.");
        } finally {
            submitting.current = false;
            setSaving(false);
        }
    }

    return (
        <form className="fd-card max-w-2xl space-y-5 p-5 sm:p-6" aria-busy={saving} onSubmit={saveClient}>
            <fieldset disabled={saving} className="space-y-4">
                {fields.map(({ name, label, required, ...attributes }) => {
                    const id = `client-${name}`;
                    const error = errors[name]?.[0];
                    return (
                        <div key={name}>
                            <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
                                {label} <span className="font-normal text-slate-600">({required ? "required" : "optional"})</span>
                            </label>
                            <input id={id} name={name} defaultValue={client?.[name] ?? ""} required={required}
                                aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}
                                className="fd-input" {...attributes} />
                            {error && <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-red-700">{error}</p>}
                        </div>
                    );
                })}
            </fieldset>
            <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-4">
                <button type="submit" disabled={saving} className="fd-button fd-primary">
                    {saving ? <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" />
                        : <Save size={16} aria-hidden="true" />}
                    {saving ? "Saving…" : client ? "Save Changes" : "Save Client"}
                </button>
                {!saving && <Link to={client ? `/admin/clients/${client.id}` : "/admin/clients"}
                    className="fd-button fd-secondary">Cancel</Link>}
            </div>
        </form>
    );
}
