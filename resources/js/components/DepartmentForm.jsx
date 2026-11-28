import { useId, useRef, useState } from "react";
import { LoaderCircle, Plus } from "lucide-react";
import api, { initializeSanctumSession } from "../lib/api";
import { notify, notifyApiError, validationErrors } from "../lib/notifications";

export default function DepartmentForm({ onCreated, onCancel }) {
    const id = useId();
    const submitting = useRef(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    async function handleSubmit(event) {
        event.preventDefault();
        if (submitting.current) return;

        const name = new FormData(event.currentTarget).get("name").trim();
        if (!name) {
            setError("Enter a department name.");
            return;
        }

        submitting.current = true;
        setSaving(true);
        setError("");
        try {
            await initializeSanctumSession();
            const { data } = await api.post("/api/departments", { name });
            notify.success("Department created successfully.");
            onCreated(data.department);
        } catch (error) {
            const fieldError = validationErrors(error).name?.[0];
            if (fieldError) setError(fieldError);
            else notifyApiError(error, "Unable to add the department. Please try again.");
        } finally {
            submitting.current = false;
            setSaving(false);
        }
    }

    return (
        <form onSubmit={handleSubmit} aria-busy={saving} className="space-y-4">
            <fieldset disabled={saving}>
                <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">Department name (required)</label>
                <input id={id} name="name" required maxLength={120} className="fd-input"
                    placeholder="e.g. Engineering" aria-invalid={Boolean(error)}
                    aria-describedby={error ? `${id}-error` : undefined} />
                {error && <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-red-700">{error}</p>}
            </fieldset>
            <div className="flex flex-wrap justify-end gap-2">
                <button type="button" disabled={saving} onClick={onCancel} className="fd-button fd-secondary">Cancel</button>
                <button type="submit" disabled={saving} className="fd-button fd-primary">
                    {saving ? <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                    {saving ? "Adding…" : "Add Department"}
                </button>
            </div>
        </form>
    );
}
