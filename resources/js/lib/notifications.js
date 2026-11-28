import { createElement } from "react";
import { Info } from "lucide-react";
import toast from "react-hot-toast";

const reportedErrors = new WeakSet();
const sessionExpired = "Your session has expired. Please log in again.";
export const validationMessage = "Please check the highlighted fields.";

export const notify = {
    success: (message) => toast.success(message, { id: `success:${message}` }),
    error: (message) => toast.error(message, { id: `error:${message}`, ariaProps: { role: "alert", "aria-live": "assertive" } }),
    info: (message) => toast(message, { id: `info:${message}`, icon: createElement(Info, { size: 18, color: "#5542be", "aria-hidden": true }) }),
    loading: (message) => toast.loading(message, { id: `loading:${message}` }),
    dismiss: (id) => toast.dismiss(id),
};

export function validationErrors(error) {
    return error.response?.status === 422 ? error.response.data?.errors ?? {} : {};
}

export function notifyApiError(error, fallback, {
    invalid = validationMessage,
    unauthenticated = sessionExpired,
    network = "Connection problem. Check your internet connection and try again.",
} = {}) {
    if (error.code === "ERR_CANCELED" || reportedErrors.has(error)) return;
    reportedErrors.add(error);

    const status = error.response?.status;
    if (import.meta.env?.DEV) {
        // Axios errors can carry authorization headers, passwords, and invitation tokens.
        console.debug("[FlowDesk API]", { action: fallback, status, code: error.code, method: error.config?.method });
    }

    switch (status) {
        case 401:
            return notify.error(unauthenticated);
        case 403:
            return notify.error("Access denied. You do not have permission to do this.");
        case 404:
            return notify.error("The requested resource was not found.");
        case 419:
            return notify.error("Your secure session has expired. Refresh the page and try again.");
        case 422:
            return notify.error(invalid);
        case 429:
            return notify.error("Too many attempts. Please wait and try again.");
        default:
            return notify.error(error.request && !error.response
                ? network
                : fallback);
    }
}
