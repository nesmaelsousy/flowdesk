import { Toaster } from "react-hot-toast";

export default function GlobalToaster() {
    return (
        <Toaster
            position="top-right"
            gutter={8}
            containerStyle={{ top: "max(1rem, env(safe-area-inset-top))", right: "max(1rem, env(safe-area-inset-right))", left: 16 }}
            toastOptions={{
                duration: 4000,
                style: {
                    direction: "ltr",
                    color: "#17194a",
                    background: "#fff",
                    border: "1px solid #e2e8f0",
                    borderRadius: "12px",
                    boxShadow: "0 8px 24px rgb(23 25 74 / 12%)",
                    maxWidth: "min(26rem, 100%)",
                },
                success: { iconTheme: { primary: "#047857", secondary: "#fff" } },
                error: { duration: 6000, iconTheme: { primary: "#b91c1c", secondary: "#fff" } },
                loading: { duration: Infinity, iconTheme: { primary: "#6754d9", secondary: "#e0e7ff" } },
            }}
        />
    );
}
