const statuses = {
    active: ["Active", "bg-emerald-50 text-emerald-800"],
    inactive: ["Inactive", "bg-slate-100 text-slate-700"],
    invited: ["Invited", "bg-indigo-50 text-indigo-800"],
    delivery_pending: ["Invitation delivery unconfirmed", "bg-amber-50 text-amber-900"],
    expired: ["Invitation expired", "bg-amber-50 text-amber-900"],
    delivery_failed: ["Invitation email failed", "bg-amber-50 text-amber-900"],
};

export default function EmployeeStatus({ status, wrap = false }) {
    const [label, style] = statuses[status] ?? ["Unknown status", "bg-slate-100 text-slate-700"];

    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${wrap ? "max-w-full" : "whitespace-nowrap"} ${style}`}>
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
            {label}
        </span>
    );
}
