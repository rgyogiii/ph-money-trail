import { isUnknown } from "@ph-money-trail/pipeline/model/evidence";
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import {
  type OfficeRecord,
  type OfficeYear,
} from "@ph-money-trail/pipeline/model/records";
import { useMemo, useRef, useState } from "react";
import { retrievedOf } from "../caseActions";
import { type TrailStep, trailOf } from "../lib/trail";
import { type Selection } from "../lib/trailMap";
import { ContractorDetails, DetailsPanel, StepDetails } from "./DetailsPanel";
import { OfficeTabs } from "./OfficeTabs";
import { OfficeTrail } from "./OfficeTrail";

/** What the panel shows for the picked step or contractor. */
function SelectionDetails({
  selection,
  steps,
  office,
  entry,
  meta,
}: {
  selection: Selection;
  steps: ReadonlyArray<TrailStep>;
  office: OfficeRecord;
  entry: OfficeYear;
  meta: BuildMeta;
}) {
  if (selection.kind === "contractor") {
    return (
      <ContractorDetails share={selection.share} entry={entry} meta={meta} />
    );
  }
  const index = steps.findIndex((step) => step.id === selection.id);
  const step = steps[index];
  if (step == null) return null;
  return (
    <StepDetails
      office={office}
      entry={entry}
      step={step}
      position={index + 1}
      meta={meta}
    />
  );
}

/** The working part of an office page: the map of the trail, the panel with the details, and the tabs below the map. */
export function OfficeWorkspace({
  office,
  entry,
  meta,
}: {
  office: OfficeRecord;
  /** The year of the record that the page shows. */
  entry: OfficeYear;
  meta: BuildMeta;
}) {
  const steps = useMemo(
    () => trailOf(office, entry.year, retrievedOf(meta)),
    [office, entry, meta],
  );
  const [selection, setSelection] = useState<Selection>(() => {
    // Most offices have no budget data, so the panel opens on the first step that has an amount.
    const known = steps.find((step) => !isUnknown(step.amount));
    return { kind: "step", id: known?.id ?? "assigned" };
  });
  // The panel always shows on a wide screen. On a small one it covers the page, so it waits for a click.
  const [open, setOpen] = useState(false);
  const map = useRef<HTMLDivElement>(null);

  // As a key, it gives each record a new panel, which starts at its top and has its own pin.
  const picked =
    selection.kind === "contractor" ? selection.share.id : selection.id;

  function select(next: Selection) {
    setSelection(next);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    // The focus goes back to the button that opened the sheet.
    map.current
      ?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
      ?.focus();
  }

  return (
    // The second row takes the rest of the height, so a panel taller than the map leaves no gap above the tabs.
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div ref={map} className="min-w-0">
        <OfficeTrail
          steps={steps}
          awards={entry.awards}
          selection={selection}
          onSelect={select}
        />
      </div>
      {/* The panel comes before the tabs, so the Tab key reaches it right after the map. */}
      <DetailsPanel key={picked} open={open} onClose={close}>
        <SelectionDetails
          selection={selection}
          steps={steps}
          office={office}
          entry={entry}
          meta={meta}
        />
      </DetailsPanel>
      <div className="min-w-0">
        <OfficeTabs office={office} entry={entry} meta={meta} />
      </div>
    </div>
  );
}
