import { Building2, CalendarDays, CalendarRange, FileText, Info, Pencil, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import ProfileInfoSection from "../ProfileInfoSection";
import { formatProjectDate, priorities, ProjectActions, ProjectBadge, ProjectLead, statuses } from "./ProjectResults";

export function ProjectDetailsHeader({ project, onAction }) {
    return (
        <header className="fd-card flex flex-wrap items-start justify-between gap-4 border-t-4 border-t-flow-purple px-5 py-5 sm:px-6">
            <div className="min-w-0">
                <span className="project-code">{project.project_code}</span>
                <h1 className="mt-2 text-2xl font-bold tracking-tight text-flow-navy wrap-anywhere sm:text-3xl">
                    {project.name}
                </h1>
                <div className="mt-2 flex flex-wrap gap-2">
                    <ProjectBadge value={project.status} labels={statuses} />
                    <ProjectBadge value={project.priority} labels={priorities} />
                </div>
            </div>
            <div className="flex flex-wrap gap-2">
                <button type="button" className="fd-button fd-primary" onClick={() => onAction("edit")}>
                    <Pencil size={16} aria-hidden="true" /> Edit Project
                </button>
                <ProjectActions project={project} onAction={onAction} header />
            </div>
        </header>
    );
}

export function ProjectSummary({ project }) {
    const now = new Date();
    const today = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
    const overdue = project.status !== "completed" && project.deadline && project.deadline < today;

    const items = [
        ["Client", Building2, project.client?.name ?? "Not available"],
        ["Project Lead", UserRound, project.project_manager?.name ?? "Unassigned"],
        ["Start Date", CalendarDays, formatProjectDate(project.start_date)],
        ["Deadline", CalendarRange, formatProjectDate(project.deadline)],
    ];

    return (
        <dl aria-label="Project summary" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {items.map(([label, Icon, value]) => (
                <div key={label} className="fd-card flex min-w-0 items-start gap-3 p-4">
                    <span className="project-icon"><Icon size={15} aria-hidden="true" /></span>
                    <div className="min-w-0">
                        <dt className="text-xs font-medium text-slate-600">{label}</dt>
                        <dd className={`mt-1 text-sm font-semibold wrap-anywhere ${label === "Deadline" && overdue ? "text-red-700" : "text-flow-navy"}`}>
                            {value}
                            {label === "Deadline" && overdue && (
                                <span className="ms-2 inline-block rounded bg-red-50 px-1.5 py-0.5 text-xs">Overdue</span>
                            )}
                        </dd>
                    </div>
                </div>
            ))}
        </dl>
    );
}

export function ProjectOverview({ project }) {
    const client = project.client;

    return (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <section className="fd-card min-w-0 p-5" aria-labelledby="project-scope-title">
                <h2 id="project-scope-title" className="flex items-center gap-2 text-sm font-semibold text-flow-navy">
                    <FileText size={18} className="text-indigo-700" aria-hidden="true" /> Scope &amp; Objectives
                </h2>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-700 wrap-anywhere">
                    {project.description?.trim() ? project.description : "No description provided."}
                </p>
            </section>
            <aside className="grid min-w-0 gap-3" aria-label="Project information">
                <section className="fd-card p-4 sm:p-5" aria-labelledby="project-manager-title">
                    <h2 id="project-manager-title" className="mb-4 flex items-center gap-2 text-sm font-semibold text-flow-navy">
                        <UserRound size={18} className="text-indigo-700" aria-hidden="true" /> Project Manager
                    </h2>
                    <ProjectLead lead={project.project_manager} link />
                </section>
                <div className="fd-card">
                    <ProfileInfoSection title="Client Information" icon={Building2} fields={[
                        { label: "Client name", wide: true, value: client && (
                            <Link to={`/admin/clients/${client.id}`} className="text-indigo-800 hover:underline">{client.name}</Link>
                        ) },
                    ]} />
                </div>
                <div className="fd-card">
                    <ProfileInfoSection title="Project Information" icon={Info} fields={[
                        { label: "Created by", value: project.created_by ? `User #${project.created_by}` : null, wide: true },
                        { label: "Creation date", value: formatProjectDate(project.created_at) },
                        { label: "Last updated", value: formatProjectDate(project.updated_at) },
                    ]} />
                </div>
            </aside>
        </div>
    );
}
