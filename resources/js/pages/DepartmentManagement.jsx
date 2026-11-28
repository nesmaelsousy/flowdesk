import { useEffect, useRef, useState } from "react";
import { Building2, Plus } from "lucide-react";
import ContentState from "../components/ContentState";
import DepartmentDialog from "../components/DepartmentDialog";
import PageHeader from "../components/PageHeader";
import api from "../lib/api";

export default function DepartmentManagement() {
    const dialog = useRef(null);
    const [departments, setDepartments] = useState(null);
    const [error, setError] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        api.get("/api/departments", { signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) setDepartments(data.departments);
            })
            .catch(() => {
                if (!controller.signal.aborted) setError(true);
            });
        return () => controller.abort();
    }, [attempt]);

    function departmentCreated(department) {
        setDepartments((previous) => [...previous, department].sort((a, b) => a.name.localeCompare(b.name)));
    }

    return (
        <section aria-labelledby="departments-title">
            <PageHeader id="departments-title" title="Department Management"
                description="View and add departments available on employee profiles."
                back={{ to: "/admin/dashboard", label: "Back to dashboard" }}
                action={
                    <button type="button" className="fd-button fd-primary" disabled={departments === null}
                        onClick={() => {
                            dialog.current.showModal();
                        }}>
                        <Plus size={16} aria-hidden="true" /> Add Department
                    </button>
                } />
            {error ? (
                <ContentState error title="Departments couldn’t be loaded">
                    <button type="button" className="fd-button fd-secondary mt-2" onClick={() => {
                        setError(false);
                        setAttempt((value) => value + 1);
                    }}>Try again</button>
                </ContentState>
            ) : departments === null ? (
                <ContentState loading title="Loading departments…" />
            ) : departments.length === 0 ? (
                <ContentState icon={Building2} title="No departments yet">
                    Add a department to make it available on employee profiles.
                </ContentState>
            ) : (
                <div className="fd-card overflow-x-auto" role="region" aria-label="Departments" tabIndex={0}>
                    <table className="fd-table">
                        <thead><tr><th scope="col">Department name</th></tr></thead>
                        <tbody>
                            {departments.map(({ id, name }) => (
                                <tr key={id}><th scope="row" className="break-words font-medium text-slate-900">{name}</th></tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <DepartmentDialog dialogRef={dialog} onCreated={departmentCreated} />
        </section>
    );
}
