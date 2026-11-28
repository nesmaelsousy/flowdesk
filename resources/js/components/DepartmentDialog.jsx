import { useId, useState } from "react";
import DepartmentForm from "./DepartmentForm";

export default function DepartmentDialog({ dialogRef, onCreated }) {
    const titleId = useId();
    const [formVersion, setFormVersion] = useState(0);

    function close() {
        dialogRef.current.close();
    }

    return (
        <dialog ref={dialogRef} className="fd-dialog" aria-labelledby={titleId}
            onClose={() => setFormVersion((version) => version + 1)}
            onCancel={(event) => {
                if (event.currentTarget.querySelector('form[aria-busy="true"]')) event.preventDefault();
            }}>
            <h2 id={titleId} className="mb-4 text-lg font-semibold text-flow-navy">Add Department</h2>
            <DepartmentForm key={formVersion} onCancel={close} onCreated={(department) => {
                onCreated(department);
                close();
            }} />
        </dialog>
    );
}
