import {
    Archive, ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, Ellipsis, Eye, FolderKanban, Pencil, RefreshCw,
} from "lucide-react";
import { useId, useRef } from "react";
import { Link } from "react-router-dom";
import EmployeeAvatar from "../EmployeeAvatar";

export const statuses = {
    planned: "Planned", in_progress: "In Progress", completed: "Completed", on_hold: "On Hold",
};
export const priorities = { low: "Low", medium: "Medium", high: "High" };

const headings = [
    ["Project Name & Code", "name"], ["Client"], ["Status", "status"], ["Priority", "priority"],
    ["Start Date", "start_date"], ["Deadline", "deadline"], ["Project Lead"], ["Actions"],
];
const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "2-digit", year: "numeric", timeZone: "UTC" });

export function formatProjectDate(date) {
    return date ? dateFormat.format(new Date(date.length === 10 ? date + "T00:00:00Z" : date)) : "—";
}

function ProjectIdentity({ project, detailsTo }) {
    return (
        <div className="project-identity">
            <span className="project-icon"><FolderKanban size={15} aria-hidden="true" /></span>
            <div>
                <strong><Link className="hover:text-flow-purple hover:underline" to={detailsTo}>{project.name}</Link></strong>
                <span className="project-code">{project.project_code}</span>
            </div>
        </div>
    );
}

export function ProjectBadge({ value, labels }) {
    return (
        <span className={`project-badge badge-${value}`}>
            {value === "completed" ? <Check size={10} aria-hidden="true" /> : <span className="project-dot" aria-hidden="true" />}
            {labels[value]}
        </span>
    );
}

export function ProjectLead({ lead, link = false }) {
    if (!lead) return <span className="project-muted">Unassigned</span>;

    return (
        <div className="project-lead">
            <EmployeeAvatar key={lead.photo_url ?? ""} name={lead.name} photoUrl={lead.photo_url} size="size-7 text-[10px]" />
            <div>
                <strong>{link ? <Link className="text-indigo-800 hover:underline" to={`/admin/employees/${lead.id}`}>{lead.name}</Link> : lead.name}</strong>
                {lead.job_title && <span>{lead.job_title}</span>}
            </div>
        </div>
    );
}

export function ProjectActions({ project, onAction, detailsTo, header = false }) {
    const menuId = useId();
    const menu = useRef(null);
    const trigger = useRef(null);

    function toggle(event) {
        event.preventDefault();
        const panel = menu.current;
        if (panel.matches(":popover-open")) {
            panel.hidePopover();
            return;
        }
        panel.showPopover();
        const anchor = trigger.current.getBoundingClientRect();
        panel.style.left = Math.max(8, anchor.right - panel.offsetWidth) + "px";
        const below = anchor.bottom + 4;
        panel.style.top = (below + panel.offsetHeight < window.innerHeight
            ? below : Math.max(8, anchor.top - panel.offsetHeight - 4)) + "px";
    }

    return (
        <div className="project-actions">
            {detailsTo && (
                <Link to={detailsTo} aria-label={`View details for ${project.name}`} title="View Details">
                    <Eye size={15} aria-hidden="true" />
                </Link>
            )}
            <button type="button" ref={trigger} popoverTarget={menuId} onClick={toggle}
                className={header ? "fd-button fd-secondary" : undefined} aria-label={`More actions for ${project.name}`}>
                <Ellipsis size={15} aria-hidden="true" /> {header && "Actions"}
            </button>
            <div id={menuId} ref={menu} popover="auto" className="project-action-popover">
                {[
                    ...(!header ? [["edit", "Edit Project", Pencil]] : []),
                    ...(detailsTo ? [["details", "View Details", Eye]] : []),
                    ["status", "Change Status", RefreshCw],
                    ["archive", "Archive Project", Archive],
                ].map(([action, label, Icon]) => (
                    action === "details" ? <Link key={action} to={detailsTo}><Icon size={14} aria-hidden="true" /> {label}</Link> : (
                    <button type="button" key={action} onClick={() => {
                        menu.current.hidePopover();
                        trigger.current.focus();
                        onAction(action, project);
                    }}>
                        <Icon size={14} aria-hidden="true" /> {label}
                    </button>)
                ))}
            </div>
        </div>
    );
}

export function ProjectTable({ projects, sort, direction, onSort, onAction, detailsSearch = "" }) {
    return (
        <div className="project-table-scroll" role="region" aria-label="Projects table" tabIndex={0}>
            <table className="project-table">
                <thead><tr>
                    {headings.map(([label, column]) => (
                        <th key={label} scope="col" aria-sort={column && sort === column
                            ? direction === "asc" ? "ascending" : "descending" : undefined}>
                            {column ? (
                                <button type="button" onClick={() => onSort(column)}>
                                    {label}
                                    {sort === column && (direction === "asc" ? <ArrowUp size={11} aria-hidden="true" /> : <ArrowDown size={11} aria-hidden="true" />)}
                                </button>
                            ) : label}
                        </th>
                    ))}
                </tr></thead>
                <tbody>
                    {projects.map((project) => (
                        <tr key={project.id}>
                            <th scope="row"><ProjectIdentity project={project} detailsTo={`/projects/${project.id}${detailsSearch}`} /></th>
                            <td>{project.client?.name ?? "—"}</td>
                            <td><ProjectBadge value={project.status} labels={statuses} /></td>
                            <td><ProjectBadge value={project.priority} labels={priorities} /></td>
                            <td className="project-date">{formatProjectDate(project.start_date)}</td>
                            <td className="project-date">{formatProjectDate(project.deadline)}</td>
                            <td><ProjectLead lead={project.project_manager} /></td>
                            <td><ProjectActions project={project} onAction={onAction} detailsTo={`/projects/${project.id}${detailsSearch}`} /></td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export function ProjectGrid({ projects, onAction, detailsSearch = "" }) {
    return (
        <div className="project-grid">
            {projects.map((project) => (
                <article key={project.id} className="project-grid-card">
                    <header><ProjectIdentity project={project} detailsTo={`/projects/${project.id}${detailsSearch}`} /><ProjectActions project={project} onAction={onAction} detailsTo={`/projects/${project.id}${detailsSearch}`} /></header>
                    <div className="project-grid-badges">
                        <ProjectBadge value={project.status} labels={statuses} />
                        <ProjectBadge value={project.priority} labels={priorities} />
                    </div>
                    <dl>
                        <div><dt>Client</dt><dd>{project.client?.name ?? "—"}</dd></div>
                        <div><dt>Project Lead</dt><dd><ProjectLead lead={project.project_manager} /></dd></div>
                        <div><dt>Start Date</dt><dd>{formatProjectDate(project.start_date)}</dd></div>
                        <div><dt>Deadline</dt><dd>{formatProjectDate(project.deadline)}</dd></div>
                    </dl>
                </article>
            ))}
        </div>
    );
}

export function ProjectPagination({ meta, totalLabel, perPage, onPage, onPageSize }) {
    const page = meta?.current_page ?? 1;
    const last = meta?.last_page ?? 1;
    const firstVisible = Math.max(1, Math.min(page - 1, last - 3));
    const visible = Array.from({ length: Math.min(last, 4) }, (_, index) => firstVisible + index);

    return (
        <footer className="project-pagination">
            <span>{totalLabel}</span>
            <div className="project-page-controls">
                <label>Rows:
                    <select value={perPage} onChange={(event) => onPageSize(Number(event.target.value))}>
                        {[10, 25, 50, 100].map((count) => <option key={count} value={count}>{count} per page</option>)}
                    </select>
                </label>
                <nav aria-label="Project pagination">
                    <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
                        <ChevronLeft size={14} aria-hidden="true" />
                    </button>
                    {visible.map((number) => <button type="button" key={number}
                        aria-label={`Page ${number}`} aria-current={number === page ? "page" : undefined}
                        onClick={() => onPage(number)}>{number}</button>)}
                    <button type="button" aria-label="Next page" disabled={page >= last} onClick={() => onPage(page + 1)}>
                        <ChevronRight size={14} aria-hidden="true" />
                    </button>
                </nav>
            </div>
        </footer>
    );
}
