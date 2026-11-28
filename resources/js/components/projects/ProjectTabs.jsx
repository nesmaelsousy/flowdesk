import { useId, useRef, useState } from "react";

export default function ProjectTabs({ tabs }) {
    const id = useId();
    const [activeId, setActiveId] = useState(tabs[0].id);
    const buttons = useRef([]);
    const activeTab = tabs.find((tab) => tab.id === activeId);
    const Content = activeTab.content;

    function handleKey(event, index) {
        const target = {
            ArrowLeft: (index + tabs.length - 1) % tabs.length,
            ArrowRight: (index + 1) % tabs.length,
            Home: 0,
            End: tabs.length - 1,
        }[event.key];
        if (target === undefined) return;

        event.preventDefault();
        setActiveId(tabs[target].id);
        buttons.current[target]?.focus();
    }

    return (
        <div className="min-w-0">
            <div role="tablist" aria-label="Project details" className="mb-4 flex gap-2 border-b border-slate-200">
                {tabs.map((tab, index) => (
                    <button key={tab.id} type="button" role="tab" id={`${id}-tab-${tab.id}`}
                        ref={(button) => { buttons.current[index] = button; }}
                        aria-controls={`${id}-panel-${tab.id}`} aria-selected={tab.id === activeId}
                        tabIndex={tab.id === activeId ? 0 : -1}
                        onClick={() => setActiveId(tab.id)} onKeyDown={(event) => handleKey(event, index)}
                        className="min-h-11 border-b-2 border-transparent px-4 text-sm font-semibold text-slate-600 aria-selected:border-flow-purple aria-selected:text-flow-purple">
                        {tab.label}
                    </button>
                ))}
            </div>
            <div role="tabpanel" id={`${id}-panel-${activeId}`} aria-labelledby={`${id}-tab-${activeId}`} tabIndex={0}>
                {Content}
            </div>
        </div>
    );
}
