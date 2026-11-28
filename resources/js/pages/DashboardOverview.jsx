import { ArrowRight, BriefcaseBusiness, Building2, Users } from "lucide-react";
import { Link } from "react-router-dom";
import ContentState from "../components/ContentState";
import PageHeader from "../components/PageHeader";
import { useAuth } from "../context/AuthContext";

const sections = [
    {
        title: "Clients",
        description: "View client records and manage contact details.",
        to: "/admin/clients",
        icon: BriefcaseBusiness,
    },
    {
        title: "Employees",
        description: "View employee profiles, invite new team members, and manage accounts.",
        to: "/admin/employees",
        icon: Users,
    },
    {
        title: "Departments",
        description: "View departments and add options for employee profiles.",
        to: "/admin/departments",
        icon: Building2,
    },
];

export function DashboardOverview({ role }) {
    const { user } = useAuth();
    const isAdmin = role === "admin";

    return (
        <>
            <PageHeader title={isAdmin ? "Admin Dashboard" : "Employee Dashboard"}
                description={`Welcome, ${user.name}.`} />
            {isAdmin ? (
                <div className="grid gap-4 sm:grid-cols-2">
                    {sections.map(({ title, description, to, icon: Icon }) => (
                        <Link key={to} to={to} className="fd-card group block p-6 transition-colors hover:border-indigo-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-flow-purple">
                            <div className="mb-4 flex items-center justify-between text-indigo-800">
                                <Icon size={20} aria-hidden="true" />
                                <ArrowRight size={18} aria-hidden="true" />
                            </div>
                            <h2 className="font-semibold text-flow-navy">{title}</h2>
                            <p className="mt-1 text-sm leading-6 text-slate-600">{description}</p>
                        </Link>
                    ))}
                </div>
            ) : (
                <ContentState title="Your workspace is ready">
                    Your assigned work will appear here when it becomes available.
                </ContentState>
            )}
        </>
    );
}
