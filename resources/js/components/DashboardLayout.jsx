import { useEffect, useRef, useState } from "react";
import { Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import DashboardSidebar from "./DashboardSidebar";
import { notify, notifyApiError } from "../lib/notifications";

const toggleStyle = "inline-flex size-11 items-center justify-center rounded-xl text-slate-700 hover:bg-indigo-50 hover:text-[#5542be] focus-visible:outline-2 focus-visible:outline-indigo-500";

export default function DashboardLayout() {
    const { user, logout } = useAuth();
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const mobileMenu = useRef(null);
    const [collapsed, setCollapsed] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);

    useEffect(() => {
        mobileMenu.current?.close();
    }, [pathname]);

    useEffect(() => {
        const desktop = window.matchMedia("(min-width: 48rem)");
        function closeOnDesktop(event) {
            if (event.matches) mobileMenu.current?.close();
        }
        desktop.addEventListener("change", closeOnDesktop);
        return () => desktop.removeEventListener("change", closeOnDesktop);
    }, []);

    async function handleLogout() {
        setLoggingOut(true);
        try {
            await logout();
            notify.success("You have been logged out.");
            navigate("/login", { replace: true });
        } catch (error) {
            mobileMenu.current?.close();
            notifyApiError(error, "Unable to log out. Please try again.");
        } finally {
            setLoggingOut(false);
        }
    }

    const sidebarProps = { role: user.role, onLogout: handleLogout, loggingOut };
    const DesktopToggle = collapsed ? PanelLeftOpen : PanelLeftClose;
    const desktopLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";

    return (
        <div dir="ltr" className="min-h-screen bg-slate-50 text-slate-900 md:flex">
            <a href="#main-content" className="fd-button fd-primary sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50">Skip to content</a>
            <aside
                id="desktop-sidebar"
                className={`sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-slate-200 bg-white md:flex ${collapsed ? "w-20" : "w-64"}`}
            >
                <DashboardSidebar {...sidebarProps} collapsed={collapsed} />
            </aside>

            <dialog
                id="mobile-sidebar"
                ref={mobileMenu}
                aria-label="Dashboard navigation menu"
                onClose={() => setMobileOpen(false)}
                onClick={(event) => {
                    if (event.target === event.currentTarget) event.currentTarget.close();
                }}
                className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-72 max-w-[calc(100%_-_3rem)] bg-transparent p-0 backdrop:bg-slate-950/45"
            >
                <div className="relative flex h-full flex-col bg-white shadow-xl">
                    <button
                        type="button"
                        aria-label="Close navigation menu"
                        onClick={() => mobileMenu.current.close()}
                        className={`${toggleStyle} absolute right-1 top-1`}
                    >
                        <X size={20} aria-hidden="true" />
                    </button>
                    <DashboardSidebar {...sidebarProps} onNavigate={() => mobileMenu.current.close()} />
                </div>
            </dialog>

            <div className="min-w-0 flex-1">
                <header className="border-b border-slate-200 bg-white">
                    <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
                        <button
                            type="button"
                            aria-label="Open navigation menu"
                            aria-controls="mobile-sidebar"
                            aria-expanded={mobileOpen}
                            onClick={() => {
                                mobileMenu.current.showModal();
                                setMobileOpen(true);
                            }}
                            className={`${toggleStyle} md:hidden`}
                        >
                            <Menu size={21} aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            aria-label={desktopLabel}
                            title={desktopLabel}
                            aria-controls="desktop-sidebar"
                            aria-expanded={!collapsed}
                            onClick={() => setCollapsed((previous) => !previous)}
                            className={`${toggleStyle} hidden md:inline-flex`}
                        >
                            <DesktopToggle size={21} aria-hidden="true" />
                        </button>
                        <div className="min-w-0 text-right">
                            <p className="truncate text-sm font-semibold text-slate-800">{user.name}</p>
                            <p className="text-xs capitalize text-slate-500">{user.role}</p>
                        </div>
                    </div>
                </header>

                <main id="main-content" tabIndex={-1} className="mx-auto max-w-[100rem] px-4 py-6 sm:px-8 sm:py-9">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
