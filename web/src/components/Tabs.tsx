import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";

/** One tab: its id, its label and what it shows. */
export interface TabItem {
  id: string;
  title: string;
  content: ReactNode;
}

/** The place that a key moves to in a row of tabs, or `null` for a key that moves nowhere. */
function targetOf(key: string, index: number, count: number): number | null {
  if (key === "ArrowRight") return (index + 1) % count;
  if (key === "ArrowLeft") return (index + count - 1) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/** Opens a tab of the page from outside its row. The focus moves to the tab, so the browser scrolls to it. */
export function showTab(id: string) {
  const tab = document.getElementById(`tab-${id}`);
  tab?.click();
  tab?.focus();
}

/** The parts of a record as a row of tabs,so one part shows at a time. A page has one row at most. */
export function Tabs({
  label,
  tabs,
}: {
  /** What the tabs are about, for a screen reader. */
  label: string;
  tabs: ReadonlyArray<TabItem>;
}) {
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const shown = tabs[active];

  function move(event: KeyboardEvent) {
    const target = targetOf(event.key, active, tabs.length);
    if (target == null) return;
    event.preventDefault();
    setActive(target);
    list.current
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
      [target]?.focus();
  }

  return (
    <div className="space-y-5">
      <div
        ref={list}
        role="tablist"
        aria-label={label}
        onKeyDown={move}
        className="flex gap-x-5 overflow-x-auto border-b border-line"
      >
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={index === active}
            aria-controls="record-tab"
            // Only the selected tab is a tab stop. The arrow keys reach the others.
            tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}
            className={`-outline-offset-2 shrink-0 border-b-2 py-2 text-sm font-medium ${index === active ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {tab.title}
          </button>
        ))}
      </div>
      {shown != null && (
        <div
          key={shown.id}
          id="record-tab"
          role="tabpanel"
          aria-labelledby={`tab-${shown.id}`}
          className="space-y-3"
        >
          {shown.content}
        </div>
      )}
    </div>
  );
}
