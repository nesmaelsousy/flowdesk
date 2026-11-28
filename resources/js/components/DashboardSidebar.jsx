import { BriefcaseBusiness, Building2, FolderKanban, LayoutDashboard, LoaderCircle, LogOut, Users } from "lucide-react";
import { NavLink } from "react-router-dom";
import Brand from "./Brand";

const navigation = [
    { label: "Dashboard", icon: LayoutDashboard, path: (role) => `/${role}/dashboard` },
    { label: "Employees", icon: Users, path: () => "/admin/employees", adminOnly: true },
    { label: "Departments", icon: Building2, path: () => "/admin/departments", adminOnly: true },
    { label: "Clients", icon: BriefcaseBusiness, path: () => "/admin/clients", adminOnly: true },
    { label: "Projects", icon: FolderKanban, path: () => "/projects", adminOnly: true },
];

export default function DashboardSidebar({ role, collapsed = false, onNavigate, onLogout, loggingOut }) {
    const row = `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium ${collapsed ? "justify-center" : ""}`;
    const labelClass = collapsed ? "sr-only" : undefined;

    return (
        <>
            <div className="flex min-h-20 items-center justify-center px-2">
                <Brand compact />
            </div>
            <nav aria-label="Dashboard navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
                {navigation.filter((item) => !item.adminOnly || role === "admin").map(({ label, icon: Icon, path }) => (
                    <NavLink
                        key={label}
                        to={path(role)}
                        end={label === "Dashboard"}
                        onClick={onNavigate}
                        title={collapsed ? label : undefined}
                        className={({ isActive }) => `${row} focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                            isActive ? "bg-indigo-100 font-semibold text-indigo-900" : "text-slate-700 hover:bg-slate-100"
                        }`}
                    >
                        <Icon size={19} className="shrink-0" aria-hidden="true" />
                        <span className={labelClass}>{label}</span>
                    </NavLink>
                ))}
            </nav>
            <div className="border-t border-slate-200 p-3">
                <button
                    type="button"
                    onClick={onLogout}
                    disabled={loggingOut}
                    title={collapsed ? "Log out" : undefined}
                    className={`${row} w-full text-slate-700 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-indigo-500 disabled:opacity-60`}
                >
                    {loggingOut ? <LoaderCircle size={19} className="shrink-0 motion-safe:animate-spin" aria-hidden="true" /> : <LogOut size={19} className="shrink-0" aria-hidden="true" />}
                    <span className={labelClass}>{loggingOut ? "Logging out…" : "Log out"}</span>
                </button>
            </div>
        </>
    );
}
