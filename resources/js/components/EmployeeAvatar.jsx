import { useState } from "react";

export default function EmployeeAvatar({ name, photoUrl, size = "size-9" }) {
    const [failed, setFailed] = useState(false);

    if (photoUrl && !failed) {
        return (
            <img src={photoUrl} alt="" onError={() => setFailed(true)}
                className={`${size} shrink-0 rounded-full object-cover`} />
        );
    }

    return (
        <span aria-hidden="true" className={`${size} inline-flex shrink-0 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-800`}>
            {Array.from(name.trim())[0]?.toLocaleUpperCase()}
        </span>
    );
}
