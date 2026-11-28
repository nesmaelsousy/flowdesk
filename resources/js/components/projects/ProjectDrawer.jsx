import { X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import api, { initializeSanctumSession } from "../../lib/api";
import { notify, validationErrors } from "../../lib/notifications";
import { priorities, statuses } from "./ProjectResults";

function initialValues(project) {
    return {
        name: project?.name ?? "",
        client_id: String(project?.client_id ?? ""),
        priority: project?.priority ?? "medium",
        status: project?.status ?? "planned",
        start_date: project?.start_date ?? "",
        deadline: project?.deadline ?? "",
        project_manager_id: String(project?.project_manager_id ?? ""),
        description: project?.description ?? "",
    };
}

function ProjectField({ name, label, error, wide, children }) {
    const id = useId();
    return (
        <div className={wide ? "project-drawer-field project-drawer-wide" : "project-drawer-field"}>
            <label htmlFor={id}>{label}</label>
            {children({ id, name, "aria-invalid": Boolean(error), "aria-describedby": error ? id + "-error" : undefined })}
            {error && <p role="alert" id={id + "-error"}>{error}</p>}
        </div>
    );
}

export default function ProjectDrawer({ project, options, optionsError, onRetry, onClose, onSaved }) {
    const drawer = useRef(null);
    const submitting = useRef(false);
    const [values, setValues] = useState(() => initialValues(project));
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        drawer.current.showModal();
    }, []);

    function update(event) {
        const { name, value } = event.target;
        setValues((previous) => ({ ...previous, [name]: value }));
        setErrors((previous) => ({ ...previous, [name]: undefined }));
    }

    async function submit(event) {
        event.preventDefault();
        if (submitting.current || !options) return;

        const payload = {
            ...values,
            name: values.name.trim(),
            project_manager_id: values.project_manager_id || null,
            description: values.description.trim() || null,
        };
        // Existing projects can retain associations that are no longer eligible for new assignments.
        if (project && values.client_id === String(project.client_id)) delete payload.client_id;
        if (project && values.project_manager_id === String(project.project_manager_id ?? "")) delete payload.project_manager_id;

        submitting.current = true;
        setSaving(true);
        setErrors({});
        setMessage("");
        try {
            await initializeSanctumSession();
            const { data } = project ? await api.patch(`/api/projects/${project.id}`, payload)
                : await api.post("/api/projects", payload);
            drawer.current.close();
            onSaved(data.project);
            notify.success(project ? "Project changes saved." : "Project created successfully.");
        } catch (error) {
            const fields = validationErrors(error);
            setErrors(fields);
            setMessage(Object.keys(fields).some((field) => !(field in values)) || !Object.keys(fields).length
                ? "Unable to save the project. Please try again." : "");
            setSaving(false);
            submitting.current = false;
        }
    }

    const clients = options?.clients ?? [];
    const managers = options?.project_managers ?? [];
    const field = (name, label, children, wide = false) => (
        <ProjectField name={name} label={label} error={errors[name]?.[0]} wide={wide}>{children}</ProjectField>
    );

    return (
        <dialog ref={drawer} className="project-drawer" aria-labelledby="project-drawer-title" aria-describedby="project-drawer-description"
            onClose={onClose} onCancel={(event) => { if (submitting.current) event.preventDefault(); }}>
            <form onSubmit={submit} aria-busy={saving} noValidate>
                <header className="project-drawer-header">
                    <div>
                        <h2 id="project-drawer-title">{project ? "Edit Project" : "Create New Project"}</h2>
                        <p id="project-drawer-description">Initialize project workspace, assign lead, and set milestone deadlines.</p>
                    </div>
                    <button type="button" aria-label="Close project drawer" disabled={saving} onClick={() => drawer.current.close()}>
                        <X size={15} aria-hidden="true" />
                    </button>
                </header>
                <div className="project-drawer-body">
                    {message && <p className="project-drawer-error" role="alert">{message}</p>}
                    {!options && (optionsError ? (
                        <p className="project-drawer-error" role="alert">
                            Unable to load project options. <button type="button" onClick={onRetry}>Try again</button>
                        </p>
                    ) : <p role="status">Loading clients and project managers…</p>)}
                    <fieldset disabled={saving || !options}>
                        {field("name", "Project Name", (props) => <input {...props} required maxLength={255}
                            value={values.name} onChange={update} placeholder="e.g. NextGen Core Migration" />, true)}
                        {field("project_code", "Project Code", (props) => <input {...props} readOnly
                            value={project?.project_code ?? ""} placeholder="Generated on creation" />)}
                        {field("client_id", "Client", (props) => <select {...props} required value={values.client_id} onChange={update}>
                            <option value="" disabled>Select client</option>
                            {project?.client && !clients.some(({ id }) => id === project.client_id)
                                && <option value={project.client_id} disabled>{project.client.name}</option>}
                            {clients.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                        </select>)}
                        {field("priority", "Priority", (props) => <select {...props} value={values.priority} onChange={update}>
                            {Object.entries(priorities).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>)}
                        {field("status", "Status", (props) => <select {...props} value={values.status} onChange={update}>
                            {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>)}
                        {field("start_date", "Start Date", (props) => <input {...props} type="date" required value={values.start_date} onChange={update} />)}
                        {field("deadline", "Deadline", (props) => <input {...props} type="date" required value={values.deadline} onChange={update} />)}
                        {field("project_manager_id", "Project Manager", (props) => <select {...props} value={values.project_manager_id} onChange={update}>
                            <option value="">Select project manager</option>
                            {project?.project_manager && !managers.some(({ id }) => id === project.project_manager_id)
                                && <option value={project.project_manager_id} disabled>{project.project_manager.name}</option>}
                            {managers.map(({ id, name, job_title }) => (
                                <option key={id} value={id}>{job_title ? `${name} (${job_title})` : name}</option>
                            ))}
                        </select>, true)}
                        {field("description", "Scope & Objectives", (props) => <textarea {...props} rows={3}
                            value={values.description} onChange={update} placeholder="Brief technical and operational scope overview..." />, true)}
                    </fieldset>
                </div>
                <footer className="project-drawer-footer">
                    <button type="button" className="fd-button project-drawer-cancel" disabled={saving} onClick={() => drawer.current.close()}>Cancel</button>
                    <button type="submit" className="fd-button fd-primary" disabled={saving || !options}>
                        {saving ? "Saving…" : project ? "Save Changes" : "Create Project"}
                    </button>
                </footer>
            </form>
        </dialog>
    );
}
