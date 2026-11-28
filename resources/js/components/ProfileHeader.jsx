import { BriefcaseBusiness, Building2 } from "lucide-react";
import EmployeeAvatar from "./EmployeeAvatar";

export default function ProfileHeader({
    name, photoUrl, code, jobTitle, department, status, avatarIcon: AvatarIcon, summary, children,
}) {
    return (
        <header className="fd-card overflow-hidden">
            <div className="border-t-4 border-flow-purple bg-indigo-50/60 px-4 py-5 sm:px-6">
                <div className="flex items-start gap-3 sm:items-center sm:gap-5">
                    <div className="shrink-0 rounded-full bg-white p-1 text-xl shadow-sm ring-1 ring-indigo-200 sm:text-2xl">
                        {AvatarIcon ? (
                            <span className="grid size-14 place-items-center rounded-full bg-indigo-100 text-indigo-800 sm:size-20">
                                <AvatarIcon size={24} aria-hidden="true" />
                            </span>
                        ) : (
                            <EmployeeAvatar key={photoUrl ?? ""} name={name} photoUrl={photoUrl} size="size-14 sm:size-20" />
                        )}
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <h2 className="min-w-0 text-xl font-bold tracking-tight text-flow-navy [overflow-wrap:anywhere] sm:text-3xl">
                                <bdi>{name}</bdi>
                            </h2>
                            {code && <span className="text-xs font-semibold text-slate-600">{code}</span>}
                        </div>
                        {(jobTitle || department) && (
                            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-700">
                                {jobTitle && <span className="flex min-w-0 items-start gap-1.5">
                                    <BriefcaseBusiness size={16} className="mt-0.5 shrink-0 text-indigo-700" aria-hidden="true" />
                                    <bdi className="[overflow-wrap:anywhere]">{jobTitle}</bdi>
                                </span>}
                                {department && <span className="flex min-w-0 items-start gap-1.5">
                                    <Building2 size={16} className="mt-0.5 shrink-0 text-indigo-700" aria-hidden="true" />
                                    <bdi className="[overflow-wrap:anywhere]">{department}</bdi>
                                </span>}
                            </div>
                        )}
                        {summary && <div className="mt-2">{summary}</div>}
                        {status && <div className="mt-2">{status}</div>}
                    </div>
                </div>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-indigo-100 px-4 py-3 sm:justify-end sm:px-6">
                {children}
            </div>
        </header>
    );
}
