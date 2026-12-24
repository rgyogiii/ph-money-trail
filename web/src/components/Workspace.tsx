import { type ReactNode, useRef, useState } from "react";
import { DetailsPanel } from "./DetailsPanel";

/** The working part of a record's page: a map to pick from, the panel with the details, and any tabs below the map. */
export function Workspace<Picked>({
  first,
  keyOf,
  map,
  details,
  tabs = null,
}: {
  /** What the panel shows before the visitor picks something. */
  first: Picked;
  /** A stable key of what is picked. */
  keyOf(picked: Picked): string;
  /** The map. It calls `pick` for each thing that the visitor picks, and marks the picked one with `aria-pressed`. */
  map(picked: Picked, pick: (next: Picked) => void): ReactNode;
  /** What the panel shows for the picked thing. */
  details(picked: Picked): ReactNode;
  /** The tabs below the map. A page without tabs leaves them out. */
  tabs?: ReactNode;
}) {
  const [picked, setPicked] = useState(first);
  // The panel always shows on a wide screen. On a small one it covers the page, so it waits for a click.
  const [open, setOpen] = useState(false);
  const mapBox = useRef<HTMLDivElement>(null);

  function pick(next: Picked) {
    setPicked(next);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    // The focus goes back to the button that opened the sheet.
    mapBox.current
      ?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
      ?.focus();
  }

  return (
    // The second row takes the rest of the height, so a panel taller than the map leaves no gap above the tabs.
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div ref={mapBox} className="min-w-0">
        {map(picked, pick)}
      </div>
      {/* The panel comes before the tabs, so the Tab key reaches it right after the map.
          The key gives each record a new panel, which starts at its top and has its own pin. */}
      <DetailsPanel key={keyOf(picked)} open={open} onClose={close}>
        {details(picked)}
      </DetailsPanel>
      {tabs != null && <div className="min-w-0">{tabs}</div>}
    </div>
  );
}
