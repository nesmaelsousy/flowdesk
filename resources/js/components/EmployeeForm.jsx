import { LoaderCircle, Plus, Save } from "lucide-react";
import DepartmentDialog from "./DepartmentDialog";
import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { initializeSanctumSession } from "../lib/api";
import { notify, notifyApiError, validationErrors, validationMessage } from "../lib/notifications";

export const employmentTypes = {
    full_time: "Full-time", part_time: "Part-time", contract: "Contract", internship: "Internship",
};

export const profileGroups = [
    ["Account Details", [
        { name: "name", label: "Full name", required: true, maxLength: 255 },
        { name: "email", label: "Email", type: "email", required: true, maxLength: 255 },
    ]],
    ["Employment Details", [
        { name: "job_title", label: "Job title", required: true, maxLength: 120 },
        { name: "department_id", label: "Department", required: true },
        { name: "hire_date", label: "Hire date", type: "date", required: true },
        { name: "employment_type", label: "Employment type", required: true },
        { name: "work_location", label: "Work location", maxLength: 150 },
    ]],
    ["Contact Details", [
        { name: "phone", label: "Phone", type: "tel", maxLength: 32 },
        { name: "address", label: "Address", maxLength: 1000 },
        { name: "emergency_contact_name", label: "Emergency contact name", maxLength: 150 },
        { name: "emergency_contact_phone", label: "Emergency contact phone", type: "tel", maxLength: 32 },
    ]],
];

const inputStyle = "fd-input mt-1.5";

export default function EmployeeForm({ employee, initialDepartments }) {
    const navigate = useNavigate();
    const [departments, setDepartments] = useState(initialDepartments);
    const [departmentId, setDepartmentId] = useState(employee?.profile?.department_id ?? "");
    const departmentDialog = useRef(null);
    const [saving, setSaving] = useState(false);
    const [reviewCreation, setReviewCreation] = useState(false);
    const submission = useRef(false);
    const [errors, setErrors] = useState({});
    const destination = employee ? `/admin/employees/${employee.id}` : "/admin/employees";

    function departmentCreated(department) {
        setDepartments((previous) => [...previous, department].sort((a, b) => a.name.localeCompare(b.name)));
        setDepartmentId(department.id);
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (submission.current) return;

        const values = Object.fromEntries(new FormData(event.currentTarget));
        const photo = values.photo;
        delete values.photo;
        setErrors({});

        if (photo.size && (photo.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(photo.type))) {
            notify.error(validationMessage);
            setErrors({ photo: ["Choose a JPEG, PNG, or WebP image up to 5 MB."] });
            return;
        }

        submission.current = true;
        setSaving(true);
        const progress = notify.loading("Saving employee…");
        let allowRetry = true;

        try {
            try {
                await initializeSanctumSession();
            } catch (error) {
                notifyApiError(error, "Unable to prepare the request. Please try again.");
                return;
            }

            let response;
            try {
                response = employee
                    ? await api.patch(`/api/employees/${employee.id}`, values)
                    : await api.post("/api/employees", values);
            } catch (error) {
                const status = error.response?.status;
                if (!employee && (!status || status >= 500)) {
                    allowRetry = false;
                    setReviewCreation(true);
                    notifyApiError(error, "Employee creation could not be confirmed.", {
                        network: "Connection lost before creation was confirmed. Check the employee list before retrying.",
                    });
                } else {
                    setErrors(validationErrors(error));
                    notifyApiError(error, "Unable to save the employee.");
                }
                return;
            }

            const saved = response.data?.employee;
            if (!employee) {
                allowRetry = false;
                setReviewCreation(true);
            }
            if (!saved?.id || response.status !== (employee ? 200 : 201)) {
                notify.error("The server response could not be verified. Check the employee list before retrying.");
                return;
            }

            notify.success(employee ? "Employee updated successfully." : "Employee created successfully.");

            const invitationReissued = !employee || (
                employee.email !== saved.email
                && ["invited", "expired", "delivery_failed", "delivery_pending"].includes(employee.invitation_status)
            );
            if (invitationReissued && saved.invitation_status === "invited") {
                notify.info("Invitation sent successfully.");
            } else if (invitationReissued && saved.invitation_status === "delivery_failed") {
                notify.error("The invitation email could not be sent. You can resend it from Employee Details.");
            } else if (invitationReissued && saved.invitation_status === "delivery_pending") {
                notify.info("Invitation delivery is unconfirmed. Check Employee Details for its status.");
            }

            let photoValidation = "";
            if (photo.size) {
                try {
                    const upload = new FormData();
                    upload.append("_method", "PUT");
                    upload.append("photo", photo);
                    await api.post(`/api/employees/${saved.id}/photo`, upload);
                    notify.success("Profile photo uploaded successfully.");
                } catch (error) {
                    photoValidation = validationErrors(error).photo?.[0] ?? "";
                    const message = error.response?.status === 503
                        ? "Photo storage is temporarily unavailable. The employee record was saved."
                        : "Unable to upload the profile photo. Edit the employee to try again.";
                    notifyApiError(error, message, {
                        invalid: "The photo was rejected. Edit the employee to choose another image.",
                    });
                }
            }

            try {
                await navigate(`/admin/employees/${saved.id}`, {
                    replace: true,
                    state: photoValidation ? { photoValidation } : null,
                });
            } catch (error) {
                notifyApiError(error, "The employee was saved. Open Employee Details from the list.");
            }
        } finally {
            notify.dismiss(progress);
            submission.current = !allowRetry;
            setSaving(false);
        }
    }

    return (
        <div className="space-y-5">
            <form onSubmit={handleSubmit} className="max-w-4xl space-y-5" aria-busy={saving}>
                <p className="text-sm text-slate-600">Fields marked with an asterisk (*) are required.</p>
                {reviewCreation && !saving && (
                    <p className="text-sm text-slate-600">Check the employee list before submitting another request.</p>
                )}
                {profileGroups.map(([group, fields]) => (
                    <fieldset key={group} disabled={saving} className="fd-card grid min-w-0 gap-4 p-4 sm:grid-cols-2 sm:p-5">
                        <legend className="px-2 font-semibold text-[#17194a]">{group}</legend>
                        {fields.map(({ name, label, type = "text", ...attributes }) => {
                            const input = {
                                ...attributes,
                                name,
                                id: `employee-${name}`,
                                className: inputStyle,
                                "aria-invalid": Boolean(errors[name]),
                                "aria-describedby": errors[name] ? `error-${name}` : undefined,
                            };
                            const value = employee?.[name] ?? employee?.profile?.[name] ?? "";
                            return (
                                <div key={name}>
                                    <label htmlFor={input.id} className="block text-sm font-medium">{label}{attributes.required && " *"}</label>
                                    {name === "department_id" ? (
                                        <div>
                                            <select {...input} value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}>
                                                <option value="">Select a department</option>
                                                {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
                                            </select>
                                            <button type="button" className="fd-button fd-secondary mt-2" onClick={() => {
                                                departmentDialog.current.showModal();
                                            }}>
                                                <Plus size={16} aria-hidden="true" /> Add Department
                                            </button>
                                        </div>
                                    ) : name === "employment_type" ? (
                                        <select {...input} defaultValue={value}>
                                            <option value="">Select an employment type</option>
                                            {Object.entries(employmentTypes).map(([code, text]) => <option key={code} value={code}>{text}</option>)}
                                        </select>
                                    ) : name === "address" ? (
                                        <textarea {...input} defaultValue={value} rows={3} />
                                    ) : <input {...input} type={type} defaultValue={value} />}
                                    {errors[name] && <p id={`error-${name}`} className="mt-1 text-sm text-red-700">{errors[name][0]}</p>}
                                </div>
                            );
                        })}
                        {group === "Account Details" && (
                            <div>
                                <label htmlFor="employee-photo" className="block text-sm font-medium">Profile photo</label>
                                <input id="employee-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp"
                                    className={inputStyle} aria-describedby={errors.photo ? "photo-help photo-error" : "photo-help"}
                                    aria-invalid={Boolean(errors.photo)} />
                                <p id="photo-help" className="mt-1 text-xs text-slate-600">JPEG, PNG, or WebP up to 5 MB.</p>
                                {errors.photo && <p id="photo-error" className="mt-1 text-sm text-red-700">{errors.photo[0]}</p>}
                            </div>
                        )}
                    </fieldset>
                ))}
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4">
                    <button type="submit" disabled={saving || reviewCreation} className="fd-button fd-primary">
                        {saving ? <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
                        {saving ? "Saving…" : employee ? "Save Changes" : "Create Employee"}
                    </button>
                    <Link to={destination} className="fd-button fd-secondary">
                        {reviewCreation ? "Back to employees" : "Cancel"}
                    </Link>
                </div>
            </form>
            <DepartmentDialog dialogRef={departmentDialog} onCreated={departmentCreated} />
        </div>
    );
}
