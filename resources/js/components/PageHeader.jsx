import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

export default function PageHeader({ id, title, description, back, action }) {
    return (
        <header className="mb-7 space-y-4 sm:mb-8">
            {back && (
                <Link to={back.to} className="fd-button fd-secondary">
                    <ArrowLeft size={16} aria-hidden="true" />
                    {back.label}
                </Link>
            )}
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                    <h1 id={id} className="text-2xl font-bold tracking-tight text-flow-navy sm:text-3xl">{title}</h1>
                    {description && <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{description}</p>}
                </div>
                {action}
            </div>
        </header>
    );
}
