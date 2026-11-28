
export default function Brand({ compact = false, inverted = false }) {
    return (
        <div className="flex items-center" aria-label="FlowDesk">
            <img
                src="/images/flowdesk-logo.png"
                alt="FlowDesk Logo"
                className={`w-auto max-w-full object-contain ${
                    compact ? "h-16" : "h-25"
                }`}
            />
        </div>
    );
}
