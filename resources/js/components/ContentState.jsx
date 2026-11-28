import { LoaderCircle, TriangleAlert } from "lucide-react";

export default function ContentState({ loading, error, icon: Icon, title, children }) {
    const StateIcon = loading ? LoaderCircle : error ? TriangleAlert : Icon;

    return (
        <div role={loading ? "status" : error ? "alert" : undefined} className="fd-card flex flex-col items-center px-5 py-10 text-center">
            {StateIcon && (
                <span className={`mb-3 rounded-xl p-3 ${error ? "bg-red-50 text-red-700" : "bg-indigo-50 text-indigo-800"}`}>
                    <StateIcon size={20} className={loading ? "motion-safe:animate-spin" : undefined} aria-hidden="true" />
                </span>
            )}
            <p className="font-semibold text-flow-navy">{title}</p>
            {children && <div className="mt-2 text-sm text-slate-600">{children}</div>}
        </div>
    );
}
