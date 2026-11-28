export function filterClients(clients, search, contact) {
    const query = search.trim().toLowerCase();
    const phoneQuery = /^[+()\s\d.-]+$/.test(query) ? query.replace(/\D/g, "") : "";

    return clients.filter(({ name, email, phone }) => {
        const hasContact = Boolean(email?.trim() || phone?.trim());
        const matchesContact = contact === "with" ? hasContact : contact !== "without" || !hasContact;
        const matchesSearch = [name, email, phone].some((value) => value?.toLowerCase().includes(query))
            || (phoneQuery !== "" && phone?.replace(/\D/g, "").includes(phoneQuery));

        return matchesContact && matchesSearch;
    });
}
