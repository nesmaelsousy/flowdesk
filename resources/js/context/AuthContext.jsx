import { createContext, useContext, useEffect, useMemo, useState } from "react";
import api, { initializeSanctumSession } from "../lib/api";
import { notifyApiError } from "../lib/notifications";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let mounted = true;

        async function restoreSession() {
            try {
                const response = await api.get("/api/user");
                if (mounted) setUser(response.data.user);
            } catch (error) {
                if (mounted) {
                    setUser(null);
                    if (error.response?.status !== 401) {
                        notifyApiError(error, "Unable to restore your session.");
                    }
                }
            } finally {
                if (mounted) setLoading(false);
            }
        }

        restoreSession();
        return () => {
            mounted = false;
        };
    }, []);

    useEffect(() => {
        if (!user) return;

        const interceptor = api.interceptors.response.use(undefined, (error) => {
            if (error.response?.status === 401) {
                setUser(null);
                notifyApiError(error, "Unable to verify your session.");
            }
            return Promise.reject(error);
        });

        return () => api.interceptors.response.eject(interceptor);
    }, [user]);

    async function login(email, password) {
        await initializeSanctumSession();
        const response = await api.post("/api/login", { email, password });
        setUser(response.data.user);
        return response.data.user;
    }

    async function logout() {
        await api.post("/api/logout");
        setUser(null);
    }

    const value = useMemo(
        () => ({ user, loading, login, logout }),
        [user, loading],
    );

    return (
        <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) throw new Error("useAuth must be used within AuthProvider");
    return context;
}
