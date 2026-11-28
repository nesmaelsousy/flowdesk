import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ProtectedRoute, LoadingScreen } from "./components/ProtectedRoute";
import LoginPage from "./pages/LoginPage";
import GlobalToaster from "./components/GlobalToaster";
import DashboardLayout from "./components/DashboardLayout";
import { DashboardOverview } from "./pages/DashboardOverview";
import ClientManagement from "./pages/ClientManagement";
import ClientProfilePage from "./pages/ClientProfilePage";
import DepartmentManagement from "./pages/DepartmentManagement";
import EmployeeManagement from "./pages/EmployeeManagement";
import EmployeeProfilePage from "./pages/EmployeeProfilePage";
import ProjectDetailsPage from "./pages/ProjectDetailsPage";
import ProjectsPage from "./pages/ProjectsPage";
import EmployeePasswordSetup from "./pages/EmployeePasswordSetup";

function RootRedirect() {
    const { user, loading } = useAuth();
    if (loading) return <LoadingScreen />;
    if (!user) return <Navigate to="/login" replace />;
    return (
        <Navigate
            to={
                user.role === "admin"
                    ? "/admin/dashboard"
                    : "/employee/dashboard"
            }
            replace
        />
    );
}

export default function App() {
    return (
        <AuthProvider>
            <GlobalToaster />
            <BrowserRouter>
                <Routes>
                    <Route path="/" element={<RootRedirect />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/employee/setup" element={<EmployeePasswordSetup />} />

                    <Route
                        element={<ProtectedRoute allowedRoles={["admin"]} />}
                    >
                        <Route element={<DashboardLayout />}>
                            <Route path="/admin/dashboard" element={<DashboardOverview role="admin" />} />
                            <Route path="/admin/departments" element={<DepartmentManagement />} />
                            <Route path="/admin/clients" element={<ClientManagement />} />
                            <Route path="/admin/clients/new" element={<ClientProfilePage mode="create" />} />
                            <Route path="/admin/clients/:clientId" element={<ClientProfilePage mode="details" />} />
                            <Route path="/admin/clients/:clientId/edit" element={<ClientProfilePage mode="edit" />} />
                            <Route path="/projects" element={<ProjectsPage />} />
                            <Route path="/projects/:id" element={<ProjectDetailsPage />} />
                            <Route path="/admin/employees" element={<EmployeeManagement />} />
                            <Route path="/admin/employees/new" element={<EmployeeProfilePage mode="create" />} />
                            <Route path="/admin/employees/:employeeId" element={<EmployeeProfilePage mode="details" />} />
                            <Route path="/admin/employees/:employeeId/edit" element={<EmployeeProfilePage mode="edit" />} />
                        </Route>
                    </Route>

                    <Route element={<ProtectedRoute allowedRoles={["employee"]} />}>
                        <Route element={<DashboardLayout />}>
                            <Route path="/employee/dashboard" element={<DashboardOverview role="employee" />} />
                        </Route>
                    </Route>

                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
}
