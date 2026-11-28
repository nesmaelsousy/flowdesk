import {
    ArrowDownToLine, CircleCheck, CirclePause, Folder, FolderKanban, LayoutGrid,
    LoaderCircle, Plus, Search, Table2, X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import ProjectActionDialog from "../components/projects/ProjectActionDialog";
import ProjectDrawer from "../components/projects/ProjectDrawer";
import ContentState from "../components/ContentState";
import { ProjectGrid, ProjectPagination, ProjectTable, priorities, statuses } from "../components/projects/ProjectResults";
import api from "../lib/api";
import { notifyApiError } from "../lib/notifications";
import "../../css/projects.css";

const emptyFilters = { search: "", status: "", priority: "", client_id: "" };
const initialQuery = { ...emptyFilters, sort: "", direction: "desc", page: 1, per_page: 10 };
const stats = [
    ["total", "Total Projects", Folder],
    ["in_progress", "In Progress", LoaderCircle],
    ["completed", "Completed", CircleCheck],
    ["on_hold", "On Hold", CirclePause],
];

function requestParams(query) {
    return Object.fromEntries(Object.entries(query).filter(([, value]) => value !== ""));
}

function queryFromUrl(params) {
    const read = (key, allowed) => allowed.includes(params.get(key)) ? params.get(key) : initialQuery[key];
    const page = Number(params.get("page"));
    const client = params.get("client_id") ?? "";
    return {
        search: (params.get("search") ?? "").trim().slice(0, 255),
        status: read("status", Object.keys(statuses)),
        priority: read("priority", Object.keys(priorities)),
        client_id: /^[1-9]\d*$/.test(client) ? client : "",
        sort: read("sort", ["name", "project_code", "status", "priority", "start_date", "deadline", "created_at"]),
        direction: read("direction", ["asc", "desc"]),
        page: Number.isSafeInteger(page) && page > 0 ? page : 1,
        per_page: Number(read("per_page", ["10", "25", "50", "100"])),
    };
}

function ProjectFilters({ query, search, setSearch, clients, onChange, onClear, view, setView, count }) {
    return (
        <div className="project-filters">
            <div className="project-filter-fields">
                <div className="project-filter-row">
                    <label className="project-search">
                        <Search size={14} aria-hidden="true" />
                        <input aria-label="Search projects" type="search" maxLength={255} value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search projects by name, code, client" />
                    </label>
                    <select aria-label="Status" value={query.status} onChange={(event) => onChange("status", event.target.value)}>
                        <option value="">All Statuses</option>
                        {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    <select aria-label="Priority" value={query.priority} onChange={(event) => onChange("priority", event.target.value)}>
                        <option value="">All Priorities</option>
                        {Object.entries(priorities).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                </div>
                <div className="project-filter-row">
                    <select className="project-client-filter" aria-label="Client" value={query.client_id}
                        onChange={(event) => onChange("client_id", event.target.value)}>
                        <option value="">All Clients</option>
                        {clients.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                    </select>
                    <button className="project-clear" type="button" onClick={onClear}><X size={12} aria-hidden="true" /> Clear Filters</button>
                </div>
            </div>
            <div className="project-filter-summary">
                <span role="status">{count}</span>
                <div className="project-view-toggle" role="group" aria-label="Project view">
                    <button type="button" aria-label="Table view" aria-pressed={view === "table"} onClick={() => setView("table")}>
                        <Table2 size={15} aria-hidden="true" />
                    </button>
                    <button type="button" aria-label="Grid view" aria-pressed={view === "grid"} onClick={() => setView("grid")}>
                        <LayoutGrid size={15} aria-hidden="true" />
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function ProjectsPage() {
    const [params, setParams] = useSearchParams();
    const [query, setQuery] = useState(() => queryFromUrl(params));
    const [search, setSearch] = useState(query.search);
    const [view, setView] = useState("table");
    const [result, setResult] = useState(null);
    const [statistics, setStatistics] = useState(null);
    const [options, setOptions] = useState(null);
    const [optionsError, setOptionsError] = useState(false);
    const [activeAction, setActiveAction] = useState(null);
    const [summaryError, setSummaryError] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [exporting, setExporting] = useState(false);
    const queryKey = JSON.stringify(query);
    const persistedQuery = new URLSearchParams(Object.entries(query)
        .filter(([key, value]) => value !== initialQuery[key])).toString();
    const detailsSearch = persistedQuery ? "?" + persistedQuery : "";

    useEffect(() => {
        if (params.toString() !== persistedQuery) setParams(persistedQuery, { replace: true });
    }, [params, persistedQuery, setParams]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setQuery((previous) => previous.search === search.trim() ? previous : { ...previous, search: search.trim(), page: 1 });
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    useEffect(() => {
        const controller = new AbortController();
        const request = { signal: controller.signal };
        const statisticsRequest = api.get("/api/projects/statistics", request).then(({ data }) => {
            if (!controller.signal.aborted) setStatistics(data.statistics);
        });
        const optionsRequest = api.get("/api/projects/options", request).then(({ data }) => {
            if (!controller.signal.aborted) setOptions(data);
        }).catch(() => {
            if (!controller.signal.aborted) setOptionsError(true);
        });
        Promise.all([statisticsRequest, optionsRequest]).catch(() => {
            if (!controller.signal.aborted) setSummaryError(true);
        });
        return () => controller.abort();
    }, [attempt]);

    useEffect(() => {
        const controller = new AbortController();
        api.get("/api/projects", { params: requestParams(query), signal: controller.signal })
            .then(({ data }) => {
                if (controller.signal.aborted) return;
                if (query.page > data.meta.last_page) {
                    setQuery((previous) => ({ ...previous, page: data.meta.last_page }));
                } else {
                    setResult({ key: queryKey, projects: data.projects, meta: data.meta });
                }
            })
            .catch(() => {
                if (!controller.signal.aborted) setResult({ key: queryKey, error: true });
            });
        return () => controller.abort();
    }, [query, queryKey, attempt]);

    const current = result?.key === queryKey ? result : null;
    const meta = current?.meta;
    const projects = current?.projects ?? [];
    const hasFilters = Object.keys(emptyFilters).some((key) => query[key]);

    function changeQuery(key, value) {
        setQuery((previous) => ({ ...previous, [key]: value, page: key === "page" ? value : 1 }));
    }

    function changeSort(column) {
        setQuery((previous) => ({
            ...previous, page: 1, sort: column,
            direction: previous.sort === column && previous.direction === "asc" ? "desc" : "asc",
        }));
    }

    function clearFilters() {
        setSearch("");
        setQuery((previous) => ({ ...previous, ...emptyFilters, page: 1 }));
    }

    function openAction(action, project = null) {
        setActiveAction({ action, project });
    }

    function retry() {
        setResult(null);
        setSummaryError(false);
        setOptionsError(false);
        setAttempt((value) => value + 1);
    }

    async function exportCsv() {
        if (exporting) return;
        setExporting(true);
        try {
            const { page, per_page, ...filters } = query;
            const { data } = await api.get("/api/projects/export", {
                params: requestParams({ ...filters, search: search.trim() }),
                responseType: "blob",
            });
            const url = URL.createObjectURL(data);
            const link = document.createElement("a");
            link.href = url;
            link.download = "projects.csv";
            document.body.append(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (error) {
            notifyApiError(error, "Unable to export projects. Please try again.");
        } finally {
            setExporting(false);
        }
    }

    const resultsCount = meta ? `Showing ${projects.length} of ${meta.total} projects` : current?.error ? "Results unavailable" : "Loading projects…";
    const totalLabel = meta?.total ? `Showing ${meta.from} to ${meta.to} of ${meta.total} projects` : "Showing 0 projects";

    return (
        <section className="projects-page" aria-labelledby="projects-title">
            <header className="project-page-header">
                <div>
                    <h1 id="projects-title">Projects</h1>
                    <p>Manage, allocate, and orchestrate delivery timelines across cross-functional client workspaces.</p>
                </div>
                <div className="project-header-actions">
                    <button type="button" className="fd-button project-export" onClick={exportCsv} disabled={exporting}>
                        {exporting ? <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" /> : <ArrowDownToLine size={16} aria-hidden="true" />}
                        {exporting ? "Exporting…" : "Export CSV"}
                    </button>
                    <button type="button" className="fd-button fd-primary project-new" onClick={() => openAction("create")}>
                        <Plus size={16} aria-hidden="true" /> New Project
                    </button>
                </div>
            </header>

            <div className="project-statistics" aria-label="Project statistics" aria-busy={!statistics && !summaryError}>
                {stats.map(([key, label, Icon]) => (
                    <div className="project-stat" key={key}>
                        <div><h2>{label}</h2><span className="project-stat-icon"><Icon size={17} aria-hidden="true" /></span></div>
                        <strong>{statistics ? statistics[key].toLocaleString("en-US") : "—"}</strong>
                        {key === "total" && statistics && <p>Across {statistics.distinct_clients.toLocaleString("en-US")} client accounts</p>}
                    </div>
                ))}
            </div>
            {(summaryError || optionsError) && <p role="alert" className="project-request-error">
                Some project information couldn’t be loaded. <button type="button" onClick={retry}>Try again</button>
            </p>}

            <ProjectFilters query={query} search={search} setSearch={setSearch} clients={options?.clients ?? []}
                onChange={changeQuery} onClear={clearFilters} view={view} setView={setView} count={resultsCount} />

            {!current ? <ContentState loading title="Loading projects…" />
                : current.error ? <ContentState error title="Unable to load projects">
                    <button type="button" className="fd-button fd-secondary" onClick={retry}>Try again</button>
                </ContentState>
                    : projects.length === 0 ? <ContentState icon={hasFilters ? Search : FolderKanban}
                        title={hasFilters ? "No matching projects" : "No projects yet"}>
                        {hasFilters
                            ? <button type="button" className="fd-button fd-secondary" onClick={clearFilters}>Clear Filters</button>
                            : "Projects will appear here once they are created."}
                    </ContentState>
                        : <div className="project-results">
                            {view === "table"
                                ? <ProjectTable projects={projects} sort={query.sort} direction={query.direction} onSort={changeSort} onAction={openAction} detailsSearch={detailsSearch} />
                                : <ProjectGrid projects={projects} onAction={openAction} detailsSearch={detailsSearch} />}
                            <ProjectPagination meta={meta} totalLabel={totalLabel} perPage={query.per_page}
                                onPage={(page) => changeQuery("page", page)} onPageSize={(size) => changeQuery("per_page", size)} />
                        </div>}
            {activeAction && (["create", "edit"].includes(activeAction.action) ? (
                <ProjectDrawer project={activeAction.project} options={options} optionsError={optionsError}
                    onRetry={retry} onClose={() => setActiveAction(null)} onSaved={retry} />
            ) : (
                <ProjectActionDialog action={activeAction.action} project={activeAction.project}
                    onClose={() => setActiveAction(null)} onSaved={retry} />
            ))}
        </section>
    );
}
