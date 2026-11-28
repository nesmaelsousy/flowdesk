import { useId } from "react";

function ProfileField({ label, value, wide }) {
    return (
        <div className={wide ? "min-w-0 sm:col-span-2" : "min-w-0"}>
            <dt className="text-xs font-medium text-slate-600">{label}</dt>
            <dd className="mt-1 whitespace-pre-wrap text-sm font-medium text-slate-900 [overflow-wrap:anywhere]">
                {value ? <bdi>{value}</bdi> : <span className="font-normal text-slate-600">Not provided</span>}
            </dd>
        </div>
    );
}

export default function ProfileInfoSection({ title, icon: Icon, fields }) {
    const titleId = useId();

    return (
        <section aria-labelledby={titleId} className="min-w-0 p-4 sm:p-5">
            <h3 id={titleId} className="mb-4 flex items-center gap-2 text-sm font-semibold text-flow-navy">
                <Icon size={18} className="shrink-0 text-indigo-700" aria-hidden="true" />
                {title}
            </h3>
            <dl className="grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-2">
                {fields.map((field) => <ProfileField key={field.label} {...field} />)}
            </dl>
        </section>
    );
}
