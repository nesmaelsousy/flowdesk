import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import EmployeeForm, {
    employmentTypes,
} from "../components/EmployeeForm";
import ContentState from "../components/ContentState";
import ProfileHeader from "../components/ProfileHeader";
import ProfileInfoSection from "../components/ProfileInfoSection";
import PageHeader from "../components/PageHeader";
import EmployeeStatus from "../components/EmployeeStatus";
import api, { initializeSanctumSession } from "../lib/api";
import { notify, notifyApiError } from "../lib/notifications";
import { BriefcaseBusiness, ContactRound, HeartPulse, LoaderCircle, Mail, Pencil, Trash2, UserRound } from "lucide-react";

export default function EmployeeProfilePage({ mode }) {
    const { employeeId } = useParams();
    const { state } = useLocation();
    const [result, setResult] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const requestKey = `${mode}:${employeeId ?? "new"}`;

    useEffect(() => {
        const controller = new AbortController();
        const request = { signal: controller.signal };
        Promise.all([
            employeeId
                ? api.get(`/api/employees/${employeeId}`, request)
                : null,
            mode !== "details" ? api.get("/api/departments", request) : null,
        ])
            .then(([employee, departments]) => {
                if (controller.signal.aborted) return;
                setResult({
                    key: requestKey,
                    employee: employee?.data.employee,
                    departments: departments?.data.departments,
                });
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setResult({ key: requestKey, error: true });
                }
            });
        return () => controller.abort();
    }, [employeeId, mode, requestKey, attempt]);

    const title = {
        create: "Add Employee",
        edit: "Edit Employee",
        details: "Employee Details",
    }[mode];

    return (
        <section aria-labelledby="employee-profile-title">
            <PageHeader id="employee-profile-title" title={title}
                description={{
                    create: "Enter the employee’s details to create their account and send an invitation.",
                    edit: "Update account, employment, and contact information.",
                }[mode]}
                back={mode === "edit"
                    ? { to: `/admin/employees/${employeeId}`, label: "Back to employee details" }
                    : { to: "/admin/employees", label: "Back to employees" }} />
            {result?.key !== requestKey ? (
                <ContentState loading title="Loading employee information…" />
            ) : result.error ? (
                <ContentState error title="Employee information couldn’t be loaded">
                    <button type="button" className="fd-button fd-secondary mt-2" onClick={() => {
                        setResult(null);
                        setAttempt((value) => value + 1);
                    }}>Try again</button>
                </ContentState>
            ) : mode === "details" ? (
                <EmployeeDetails
                    key={requestKey}
                    initialEmployee={result.employee}
                    photoValidation={state?.photoValidation}
                />
            ) : (
                <EmployeeForm
                    key={requestKey}
                    employee={result.employee}
                    initialDepartments={result.departments}
                />
            )}
        </section>
    );
}

function EmployeeDetails({ initialEmployee, photoValidation }) {
    const photoDialog = useRef(null);
    const [employee, setEmployee] = useState(initialEmployee);
    const [busy, setBusy] = useState(null);
    const profile = employee.profile;
    const endpoint = `/api/employees/${employee.id}`;
    const pending = [
        "invited",
        "expired",
        "delivery_failed",
        "delivery_pending",
    ].includes(employee.invitation_status);

    async function updateEmployee(action) {
        if (busy) return;
        setBusy(action);

        let step = "session";

        try {
            await initializeSanctumSession();

            if (action === "resend") {
                step = "resend invitation";

                const { data } = await api.post(
                    `${endpoint}/resend-invitation`,
                );

                setEmployee(data.employee);

                if (data.employee.invitation_status === "delivery_failed") {
                    notify.error(
                        "The invitation email could not be sent. You can try again.",
                    );
                } else if (
                    data.employee.invitation_status === "delivery_pending"
                ) {
                    notify.info(
                        "Invitation delivery is unconfirmed. Check the status before resending.",
                    );
                } else {
                    notify.success("Invitation resent successfully.");
                }
            } else if (action === "remove-photo") {
                step = "delete photo";

                await api.delete(`${endpoint}/photo`);

                step = "update UI";

                setEmployee((previous) => ({
                    ...previous,
                    photo_url: null,
                }));

                notify.success("Profile photo deleted successfully.");
            }
        } catch (error) {
            console.error("FlowDesk action failed:", {
                action,
                step,
                status: error.response?.status,
                message: error.message,
            });

            notifyApiError(
                error,
                action === "resend"
                    ? "Unable to resend the invitation."
                    : "Unable to remove the photo.",
            );
        } finally {
            setBusy(null);
        }
    }

    return (
        <div className="space-y-5">
            {photoValidation && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{photoValidation}</p>
            )}
            <ProfileHeader name={employee.name} photoUrl={employee.photo_url} code={profile?.employee_code}
                jobTitle={profile?.job_title} department={profile?.department?.name}
                status={<EmployeeStatus status={employee.invitation_status} wrap />}>
                <Link
                    to={`/admin/employees/${employee.id}/edit`}
                    className="fd-button fd-primary"
                >
                    <Pencil size={16} aria-hidden="true" /> {profile ? "Edit Employee" : "Complete Profile"}
                </Link>
                {employee.photo_url && (
                    <button type="button" disabled={Boolean(busy)} onClick={() => photoDialog.current.showModal()}
                        className="fd-button fd-danger-outline">
                        {busy === "remove-photo" ? <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" /> : <Trash2 size={16} aria-hidden="true" />}
                        {busy === "remove-photo" ? "Removing…" : "Remove photo"}
                    </button>
                )}
                {pending && (
                    <button
                        type="button"
                        disabled={Boolean(busy)}
                        onClick={() => updateEmployee("resend")}
                        className="fd-button fd-secondary"
                    >
                        {busy === "resend" ? <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" /> : <Mail size={16} aria-hidden="true" />}
                        {busy === "resend" ? "Sending…" : "Resend Invitation"}
                    </button>
                )}
            </ProfileHeader>
            <dialog ref={photoDialog} className="fd-dialog" aria-labelledby="remove-photo-title" aria-describedby="remove-photo-description">
                <h2 id="remove-photo-title" className="text-lg font-semibold text-flow-navy">Remove profile photo?</h2>
                <p id="remove-photo-description" className="mt-2 text-sm text-slate-600">The employee’s initial will appear in place of the photo.</p>
                <div className="mt-5 flex flex-wrap justify-end gap-2">
                    <button type="button" autoFocus className="fd-button fd-secondary" onClick={() => photoDialog.current.close()}>Cancel</button>
                    <button type="button" className="fd-button fd-danger" onClick={() => {
                        photoDialog.current.close();
                        updateEmployee("remove-photo");
                    }}>
                        <Trash2 size={16} aria-hidden="true" /> Remove photo
                    </button>
                </div>
            </dialog>
            {!profile && (
                <p className="text-sm text-slate-600">
                    This employee’s professional profile is incomplete.
                </p>
            )}
            <div className={`fd-card grid gap-px overflow-hidden bg-slate-200 [&>section]:bg-white ${profile ? "lg:grid-cols-2" : ""}`}>
                <ProfileInfoSection title="Account Information" icon={UserRound} fields={[
                    { label: "Full name", value: employee.name },
                    { label: "Email", value: employee.email },
                ]} />
                {profile && (
                    <>
                        <ProfileInfoSection title="Employment Information" icon={BriefcaseBusiness} fields={[
                            { label: "Job title", value: profile.job_title },
                            { label: "Department", value: profile.department?.name },
                            { label: "Hire date", value: profile.hire_date },
                            { label: "Employment type", value: employmentTypes[profile.employment_type] },
                            { label: "Work location", value: profile.work_location },
                        ]} />
                        <ProfileInfoSection title="Contact Information" icon={ContactRound} fields={[
                            { label: "Phone", value: profile.phone },
                            { label: "Address", value: profile.address, wide: true },
                        ]} />
                        <ProfileInfoSection title="Emergency Contact Information" icon={HeartPulse} fields={[
                            { label: "Emergency contact name", value: profile.emergency_contact_name },
                            { label: "Emergency contact phone", value: profile.emergency_contact_phone },
                        ]} />
                    </>
                )}
            </div>
        </div>
    );
}
