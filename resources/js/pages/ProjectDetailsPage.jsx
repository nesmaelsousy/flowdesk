import { ArrowLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import ContentState from "../components/ContentState";
import ProjectActionDialog from "../components/projects/ProjectActionDialog";
import { ProjectDetailsHeader, ProjectOverview, ProjectSummary } from "../components/projects/ProjectDetailsSections";
import ProjectDrawer from "../components/projects/ProjectDrawer";
import ProjectTabs from "../components/projects/ProjectTabs";
import useProjectDetails from "../hooks/useProjectDetails";
import "../../css/projects.css";

export default function ProjectDetailsPage() {
    const { id } = useParams();
    const { search } = useLocation();

    return <ProjectDetails key={id} id={id} backTo={"/projects" + search} />;
}

function ProjectDetails({ id, backTo }) {
    const { result, optionsResult, retry, replaceProject, loadOptions } = useProjectDetails(id);
    const [action, setAction] = useState(null);
    const navigate = useNavigate();
    const project = result?.project;

    function openAction(next) {
        if (next === "edit") loadOptions();
        setAction(next);
    }

    function handleSaved(updated) {
        if (updated) replaceProject(updated);
        else navigate(backTo, { replace: true });
    }

    const unavailable = result?.error === 404;
    const unauthorized = result?.error === 401 || result?.error === 403;

    return (
        <div className="projects-page">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <nav aria-label="Breadcrumb" className="text-sm text-slate-600">
                    <ol className="flex items-center gap-2">
                        <li><Link to={backTo} className="font-semibold text-indigo-800 hover:underline">Projects</Link></li>
                        <li aria-current="page" className="flex items-center gap-2">
                            <ChevronRight size={14} aria-hidden="true" /> Project Details
                        </li>
                    </ol>
                </nav>
                <Link to={backTo} className="fd-button fd-secondary">
                    <ArrowLeft size={16} aria-hidden="true" /> Back to Projects
                </Link>
            </div>

            {!result ? <ContentState loading title="Loading project details…" />
                : result.error ? (
                    <ContentState error title={unavailable ? "Project not found" : unauthorized ? "Access denied" : "Unable to load project details"}>
                        {unavailable ? "The project may have been archived, or the link may be invalid."
                            : unauthorized ? "You do not have permission to view this project."
                                : <button type="button" className="fd-button fd-secondary" onClick={retry}>Try again</button>}
                    </ContentState>
                ) : (
                    <>
                        <ProjectDetailsHeader project={project} onAction={openAction} />
                        <ProjectSummary project={project} />
                        <ProjectTabs tabs={[{ id: "overview", label: "Overview", content: <ProjectOverview project={project} /> }]} />
                        {action === "edit" ? (
                            <ProjectDrawer project={project} options={optionsResult?.data} optionsError={optionsResult?.error}
                                onRetry={loadOptions} onClose={() => setAction(null)} onSaved={handleSaved} />
                        ) : action && (
                            <ProjectActionDialog action={action} project={project} onClose={() => setAction(null)} onSaved={handleSaved} />
                        )}
                    </>
                )}
        </div>
    );
}
