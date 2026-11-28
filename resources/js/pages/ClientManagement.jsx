import { Archive, BriefcaseBusiness, Eye, LoaderCircle, Pencil, Plus, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ContentState from "../components/ContentState";
import PageHeader from "../components/PageHeader";
import api, { initializeSanctumSession } from "../lib/api";
import { filterClients } from "../lib/clientFilters";
import { notify } from "../lib/notifications";

export default function ClientManagement() {
    const [clients, setClients] = useState(null);
    const [error, setError] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [search, setSearch] = useState("");
    const [contact, setContact] = useState("all");
    const [selected, setSelected] = useState(null);
    const [archiving, setArchiving] = useState(false);
    const [archiveError, setArchiveError] = useState(false);
    const archiveDialog = useRef(null);
    const listHeading = useRef(null);

    useEffect(() => {
        const controller = new AbortController();
        api.get("/api/clients", { signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) setClients(data.clients);
            })
            .catch(() => {
                if (!controller.signal.aborted) setError(true);
            });
        return () => controller.abort();
    }, [attempt]);

    async function archiveClient() {
        if (!selected || archiving) return;
        setArchiveError(false);
        setArchiving(true);
        try {
            await initializeSanctumSession();
            await api.post(`/api/clients/${selected.id}/archive`);
            archiveDialog.current?.close();
            setClients((previous) => previous.filter(({ id }) => id !== selected.id));
            listHeading.current?.focus();
            notify.success("Client archived successfully.");
        } catch {
            setArchiveError(true);
        } finally {
            setArchiving(false);
        }
    }

    const visibleClients = filterClients(clients ?? [], search, contact);
    const hasFilters = search.trim() !== "" || contact !== "all";

    function resetFilters() {
        setSearch("");
        setContact("all");
    }

    return (
        <section aria-labelledby="clients-title" tabIndex={-1} ref={listHeading}>
            <PageHeader id="clients-title" title="Client Management"
                description="View client records, update contact details, and archive clients."
                back={{ to: "/admin/dashboard", label: "Back to dashboard" }}
                action={<Link to="/admin/clients/new" className="fd-button fd-primary">
                    <Plus size={16} aria-hidden="true" /> Add Client
                </Link>} />

            {error ? (
                <ContentState error title="Unable to load clients">
                    <button type="button" className="fd-button fd-secondary mt-2" onClick={() => {
                        setError(false);
                        setAttempt((previous) => previous + 1);
                    }}>Try again</button>
                </ContentState>
            ) : clients === null ? (
                <ContentState loading title="Loading clients…" />
            ) : clients.length === 0 ? (
                <ContentState icon={BriefcaseBusiness} title="No clients yet">
                    Use Add Client to create the first record.
                </ContentState>
            ) : (
                <div className="space-y-4">
                    <div className="fd-card flex flex-wrap items-end gap-3 p-4">
                        <div className="min-w-0 flex-1 basis-full sm:basis-56">
                            <label htmlFor="client-search" className="mb-1.5 block text-sm font-semibold">Search clients</label>
                            <div className="relative">
                                <Search size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden="true" />
                                <input id="client-search" type="search" className="fd-input ps-9"
                                    placeholder="Name, email, or phone"
                                    value={search} onChange={(event) => setSearch(event.target.value)} />
                            </div>
                        </div>
                        <div className="min-w-0 flex-1 basis-40 sm:flex-none">
                            <label htmlFor="client-contact-filter" className="mb-1.5 block text-sm font-semibold">Contact details</label>
                            <select id="client-contact-filter" className="fd-input" value={contact}
                                onChange={(event) => setContact(event.target.value)}>
                                <option value="all">All clients</option>
                                <option value="with">Has contact details</option>
                                <option value="without">No contact details</option>
                            </select>
                        </div>
                        <button type="button" className="fd-button fd-secondary" disabled={!hasFilters}
                            onClick={resetFilters}>Clear search and filter</button>
                    </div>
                    <p role="status" className="text-sm text-slate-600">
                        Showing {visibleClients.length} of {clients.length} clients
                    </p>
                    {visibleClients.length === 0 ? (
                        <ContentState icon={Search} title="No matching clients">
                            Try a different search term or contact filter.
                        </ContentState>
                    ) : (
                        <div className="fd-card overflow-x-auto focus-visible:outline-2 focus-visible:outline-flow-purple"
                            role="region" aria-label="Client table" tabIndex={0}>
                            <table className="fd-table text-start">
                                <thead><tr>
                                    <th scope="col">Name</th>
                                    <th scope="col">Email</th>
                                    <th scope="col">Phone</th>
                                    <th scope="col">Actions</th>
                                </tr></thead>
                                <tbody>
                                    {visibleClients.map((client) => (
                                        <tr key={client.id}>
                                            <th scope="row" className="min-w-32 font-semibold text-flow-navy">
                                                <bdi className="break-words">{client.name}</bdi>
                                            </th>
                                            <td className="min-w-40 text-slate-600"><bdi className="break-all">{client.email ?? "Not provided"}</bdi></td>
                                            <td className="whitespace-nowrap text-slate-600"><bdi>{client.phone ?? "Not provided"}</bdi></td>
                                            <td>
                                                <div className="flex gap-2 whitespace-nowrap">
                                                    <Link to={`/admin/clients/${client.id}`} className="fd-button fd-secondary"
                                                        aria-label={`View details for ${client.name}`}>
                                                        <Eye size={16} aria-hidden="true" /> View
                                                    </Link>
                                                    <Link to={`/admin/clients/${client.id}/edit`} className="fd-button fd-secondary"
                                                        aria-label={`Edit ${client.name}`}>
                                                        <Pencil size={16} aria-hidden="true" /> Edit
                                                    </Link>
                                                    <button type="button" className="fd-button fd-danger-outline"
                                                        aria-label={`Archive ${client.name}`}
                                                        onClick={() => {
                                                            setArchiveError(false);
                                                            setSelected(client);
                                                            archiveDialog.current.showModal();
                                                        }}>
                                                        <Archive size={16} aria-hidden="true" /> Archive
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            <dialog ref={archiveDialog} className="fd-dialog" aria-labelledby="archive-client-title"
                aria-describedby="archive-client-description" onCancel={(event) => {
                    if (archiving) event.preventDefault();
                }}>
                <h2 id="archive-client-title" className="text-lg font-semibold text-flow-navy">Archive client?</h2>
                <p id="archive-client-description" className="mt-2 text-sm text-slate-600">
                    <bdi>{selected?.name}</bdi> will be removed from the list. Their record will be kept.
                </p>
                {archiveError && <p role="alert" className="mt-3 text-sm text-red-700">Unable to archive the client. Please try again.</p>}
                <div className="mt-5 flex flex-wrap justify-end gap-2">
                    <button type="button" autoFocus disabled={archiving} className="fd-button fd-secondary"
                        onClick={() => archiveDialog.current.close()}>Cancel</button>
                    <button type="button" disabled={archiving} onClick={archiveClient} className="fd-button fd-danger">
                        {archiving ? <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" />
                            : <Archive size={16} aria-hidden="true" />}
                        {archiving ? "Archiving…" : "Confirm Archive"}
                    </button>
                </div>
            </dialog>
        </section>
    );
}
