import { useEffect, useRef, useState } from "react";
import api, { initializeSanctumSession } from "../../lib/api";
import { notify, validationErrors } from "../../lib/notifications";
import { statuses } from "./ProjectResults";

export default function ProjectActionDialog({ action, project, onClose, onSaved }) {
    const dialog = useRef(null);
    const submitting = useRef(false);
    const [status, setStatus] = useState(project.status);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const archive = action === "archive";

    useEffect(() => {
        dialog.current.showModal();
    }, []);

    async function submit(event) {
        event.preventDefault();
        if (submitting.current) return;
        submitting.current = true;
        setBusy(true);
        setError("");
        try {
            await initializeSanctumSession();
            const endpoint = `/api/projects/${project.id}`;
            const { data } = archive ? await api.delete(endpoint) : await api.patch(endpoint + "/status", { status });
            dialog.current.close();
            onSaved(archive ? null : data.project);
            notify.success(archive ? "Project archived." : "Project status updated.");
        } catch (exception) {
            setError(validationErrors(exception).status?.[0] ?? "Unable to update the project. Please try again.");
            submitting.current = false;
            setBusy(false);
        }
    }

    return (
        <dialog ref={dialog} className="fd-dialog" aria-labelledby="project-action-title" onClose={onClose}
            onCancel={(event) => { if (submitting.current) event.preventDefault(); }}>
            <form onSubmit={submit} aria-busy={busy} className="space-y-4">
                <h2 id="project-action-title" className="text-lg font-semibold text-flow-navy">
                    {archive ? "Archive Project" : "Change Status"}
                </h2>
                {archive ? (
                    <p className="text-sm text-slate-600">Archive <strong>{project.name}</strong>? It will be removed from the active list.</p>
                ) : (
                    <label className="block text-sm font-semibold">Status
                        <select className="fd-input mt-1" value={status} disabled={busy}
                            onChange={(event) => setStatus(event.target.value)}>
                            {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                    </label>
                )}
                {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
                <div className="flex flex-wrap justify-end gap-2">
                    <button type="button" autoFocus className="fd-button fd-secondary" disabled={busy}
                        onClick={() => dialog.current.close()}>Cancel</button>
                    <button type="submit" className={`fd-button ${archive ? "fd-danger" : "fd-primary"}`}
                        disabled={busy || (!archive && status === project.status)}>
                        {busy ? "Saving…" : archive ? "Archive Project" : "Save Status"}
                    </button>
                </div>
            </form>
        </dialog>
    );
}
