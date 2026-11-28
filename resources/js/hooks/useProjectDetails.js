import { useEffect, useState } from "react";
import api from "../lib/api";

export default function useProjectDetails(id) {
    const [result, setResult] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const [optionsAttempt, setOptionsAttempt] = useState(0);
    const [optionsResult, setOptionsResult] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        api.get(`/api/projects/${id}`, { signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) setResult({ project: data.project });
            })
            .catch((error) => {
                if (!controller.signal.aborted) setResult({ error: error.response?.status ?? true });
            });
        return () => controller.abort();
    }, [id, attempt]);

    useEffect(() => {
        if (optionsAttempt === 0) return;
        const controller = new AbortController();
        api.get("/api/projects/options", { signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) setOptionsResult({ data });
            })
            .catch(() => {
                if (!controller.signal.aborted) setOptionsResult({ error: true });
            });
        return () => controller.abort();
    }, [optionsAttempt]);

    return {
        result,
        optionsResult,
        replaceProject: (project) => setResult({ project }),
        retry: () => {
            setResult(null);
            setAttempt((value) => value + 1);
        },
        loadOptions: () => {
            if (optionsResult?.data || (optionsAttempt > 0 && !optionsResult)) return;
            setOptionsResult(null);
            setOptionsAttempt((value) => value + 1);
        },
    };
}
