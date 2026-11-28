import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import api, { initializeSanctumSession } from "../lib/api";
import { notify, notifyApiError } from "../lib/notifications";
import EmployeeStatus from "../components/EmployeeStatus";
import { Archive, Eye, LoaderCircle, Pencil, Plus, Users } from "lucide-react";
import ContentState from "../components/ContentState";
import EmployeeAvatar from "../components/EmployeeAvatar";
import PageHeader from "../components/PageHeader";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeZone: "UTC",
});

export default function EmployeeManagement() {
    const [employees, setEmployees] = useState(null);
    const [error, setError] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [selected, setSelected] = useState(null);
    const [archiving, setArchiving] = useState(false);
    const archiveDialog = useRef(null);

    async function archiveEmployee() {
        if (archiving || !selected) return;
        setArchiving(true);
        try {
            await initializeSanctumSession();
            await api.post(`/api/employees/${selected.id}/archive`);
            archiveDialog.current?.close();
            setEmployees((previous) => previous.filter(({ id }) => id !== selected.id));
            notify.success("Employee archived successfully.");
        } catch (error) {
            archiveDialog.current?.close();
            notifyApiError(error, "Unable to archive the employee. Please try again.");
        } finally {
            setArchiving(false);
        }
    }

    useEffect(() => {
        const controller = new AbortController();

        api.get("/api/employees", { signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) setEmployees(data.employees);
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setError(true);
                }
            });

        return () => controller.abort();
    }, [attempt]);

    return (
        <section dir="ltr" aria-labelledby="employee-management-title">
            <PageHeader id="employee-management-title" title="Employee Management"
                description="View profiles, invite new employees, and manage account access."
                back={{ to: "/admin/dashboard", label: "Back to dashboard" }}
                action={
                    <Link to="/admin/employees/new" className="fd-button fd-primary">
                        <Plus size={16} aria-hidden="true" /> Add Employee
                    </Link>
                } />
            {error ? (
                <ContentState error title="Employee accounts couldn’t be loaded">
                    <button type="button" className="fd-button fd-secondary mt-2" onClick={() => {
                        setError(false);
                        setAttempt((value) => value + 1);
                    }}>Try again</button>
                </ContentState>
            ) : employees === null ? (
                <ContentState loading title="Loading employee accounts…" />
            ) : employees.length === 0 ? (
                <ContentState icon={Users} title="No employee accounts yet">
                    Use Add Employee to invite your first team member.
                </ContentState>
            ) : (
                <div className="fd-card overflow-x-auto focus-visible:outline-2 focus-visible:outline-flow-purple"
                    role="region" aria-label="Employee accounts table" tabIndex={0}>
                    <table aria-label="Employee accounts" className="fd-table">
                        <thead>
                            <tr>
                                <th scope="col">ID</th>
                                <th scope="col">Name</th>
                                <th scope="col">Email</th>
                                <th scope="col">Phone</th>
                               
                                <th scope="col">Department</th>
                                <th scope="col">Status</th>
                                <th scope="col" className="whitespace-nowrap">Date created</th>
                                <th scope="col">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {employees.map((employee) => (
                                <tr key={employee.id}>
                                    <td className="font-medium text-slate-600">{employee.id}</td>
                                    <th scope="row" className="font-semibold text-slate-900">
                                        <Link to={`/admin/employees/${employee.id}`} className="inline-flex min-w-36 items-center gap-2 rounded text-indigo-800 hover:underline focus-visible:outline-2 focus-visible:outline-flow-purple">
                                            <EmployeeAvatar key={employee.photo_url ?? ""} name={employee.name} photoUrl={employee.photo_url} />
                                            {employee.name}
                                        </Link>
                                    </th>
                                    <td className="min-w-40 break-all text-slate-600">{employee.email}</td>
                                    <td className="whitespace-nowrap text-slate-600">{employee.phone?.trim() || "Not provided"}</td>
                                    
                                    <td className="text-slate-600">{employee.department?.name?.trim() || "Not assigned"}</td>
                                    <td>
                                        <EmployeeStatus status={employee.invitation_status} />
                                    </td>
                                    <td className="whitespace-nowrap text-slate-600">
                                        {employee.created_at ? (
                                            <time dateTime={employee.created_at}>
                                                {dateFormatter.format(new Date(employee.created_at))}
                                            </time>
                                        ) : "Unavailable"}
                                    </td>
                                    <td>
                                        <div className="flex gap-2">
                                            <Link to={`/admin/employees/${employee.id}`} aria-label={`View details for ${employee.name}`}
                                                className="fd-button fd-secondary text-green-600 hover:text-green-900 focus-visible:outline-2 focus-visible:outline-flow-purple">
                                                <Eye size={16} aria-hidden="true" /> 
                                            </Link>
                                            <Link
                                                to={`/admin/employees/${employee.id}/edit`}
                                                aria-label={`Edit ${employee.name}`}
                                                className="fd-button fd-secondary text-blue-600 hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-flow-purple"
                                            >
                                                <Pencil size={16} aria-hidden="true" /> 
                                            </Link>
                                            <button
                                                type="button"
                                                aria-label={`Archive ${employee.name}`}
                                                onClick={() => {
                                                    setSelected(employee);
                                                    archiveDialog.current.showModal();
                                                }}
                                                className="fd-button fd-danger-outline"
                                            >
                                                <Archive size={16} aria-hidden="true" /> 
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <dialog
                ref={archiveDialog}
                aria-labelledby="archive-title"
                aria-describedby="archive-description"
                onCancel={(event) => {
                    if (archiving) event.preventDefault();
                }}
                className="fd-dialog"
            >
                <h2 id="archive-title" className="text-lg font-semibold text-[#17194a]">Archive employee?</h2>
                <p id="archive-description" className="mt-2 text-sm text-slate-600">
                    {selected?.name} will be removed from this list and lose access to FlowDesk. Their profile will be kept.
                </p>
                <div className="mt-5 flex flex-wrap justify-end gap-3">
                    <button type="button" autoFocus disabled={archiving} onClick={() => archiveDialog.current.close()}
                        className="fd-button fd-secondary">
                        Cancel
                    </button>
                    <button type="button" disabled={archiving} onClick={archiveEmployee}
                        className="fd-button fd-danger">
                        {archiving ? <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" /> : <Archive size={16} aria-hidden="true" />}
                        {archiving ? "Archiving…" : "Archive Employee"}
                    </button>
                </div>
            </dialog>
        </section>
    );
}
