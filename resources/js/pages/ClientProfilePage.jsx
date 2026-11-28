import { BriefcaseBusiness, ContactRound, Mail, Pencil, Phone } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import ClientForm from "../components/ClientForm";
import ContentState from "../components/ContentState";
import PageHeader from "../components/PageHeader";
import ProfileHeader from "../components/ProfileHeader";
import ProfileInfoSection from "../components/ProfileInfoSection";
import api from "../lib/api";

const listBack = { to: "/admin/clients", label: "Back to clients" };
const titles = { create: "Add Client", details: "Client Details", edit: "Edit Client" };

export default function ClientProfilePage({ mode }) {
    const { clientId } = useParams();

    return (
        <section aria-labelledby="client-profile-title">
            <PageHeader id="client-profile-title" title={titles[mode]}
                back={mode === "edit"
                    ? { to: `/admin/clients/${clientId}`, label: "Back to client details" }
                    : listBack} />
            {mode === "create" ? <ClientForm key="new" />
                : <ExistingClient key={`${mode}:${clientId}`} clientId={clientId} editing={mode === "edit"} />}
        </section>
    );
}

function ExistingClient({ clientId, editing }) {
    const [result, setResult] = useState(null);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        api.get(`/api/clients/${clientId}`, { signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) setResult({ client: data.client });
            })
            .catch((error) => {
                if (!controller.signal.aborted) setResult({ error: true, unavailable: error.response?.status === 404 });
            });
        return () => controller.abort();
    }, [clientId, attempt]);

    if (!result) return <ContentState loading title="Loading client details…" />;

    if (result.error) {
        return (
            <ContentState error title={result.unavailable ? "Client unavailable" : "Unable to load client details"}>
                {result.unavailable ? "The client may have been archived, or the link may be invalid." : (
                    <button type="button" className="fd-button fd-secondary mt-2" onClick={() => {
                        setResult(null);
                        setAttempt((previous) => previous + 1);
                    }}>Try again</button>
                )}
            </ContentState>
        );
    }

    const { client } = result;
    if (editing) return <ClientForm client={client} />;

    return <ClientDetails client={client} />;
}

function ClientDetails({ client }) {
    const email = client.email?.trim();
    const phone = client.phone?.trim();

    return (
        <div className="max-w-5xl space-y-4">
            <ProfileHeader name={client.name} avatarIcon={BriefcaseBusiness} summary={
                <dl className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-700">
                    <div className="flex min-w-0 items-start gap-1.5">
                        <dt className="shrink-0">
                            <Mail size={16} className="mt-0.5 text-indigo-700" aria-hidden="true" />
                            <span className="sr-only">Email</span>
                        </dt>
                        <dd className="min-w-0 [overflow-wrap:anywhere]"><bdi>{email || "Not provided"}</bdi></dd>
                    </div>
                    <div className="flex min-w-0 items-start gap-1.5">
                        <dt className="shrink-0">
                            <Phone size={16} className="mt-0.5 text-indigo-700" aria-hidden="true" />
                            <span className="sr-only">Phone</span>
                        </dt>
                        <dd className="min-w-0 [overflow-wrap:anywhere]"><bdi>{phone || "Not provided"}</bdi></dd>
                    </div>
                </dl>
            }>
                <Link to={`/admin/clients/${client.id}/edit`} className="fd-button fd-primary">
                    <Pencil size={16} aria-hidden="true" /> Edit Client
                </Link>
            </ProfileHeader>
            <div className="fd-card">
                <ProfileInfoSection title="Overview" icon={ContactRound} fields={[
                    { label: "Client name", value: client.name, wide: true },
                    { label: "Email", value: email },
                    { label: "Phone", value: phone },
                ]} />
            </div>
        </div>
    );
}
