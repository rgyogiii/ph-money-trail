import { isUnknown } from "@ph-money-trail/pipeline/model/evidence";
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import {
  type OfficeRecord,
  type OfficeYear,
} from "@ph-money-trail/pipeline/model/records";
import { useMemo, useRef, useState } from "react";
import { retrievedOf } from "../caseActions";
import { trailOf } from "../lib/trail";
import { type Selection } from "../lib/trailMap";
import { ContractorDetails, DetailsPanel, StepDetails } from "./DetailsPanel";
import { OfficeTabs } from "./OfficeTabs";
import { OfficeTrail } from "./OfficeTrail";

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

  let details = null;
  if (selection.kind === "contractor") {
    const share = selection.share;
    details = (
      <ContractorDetails
        key={share.id}
        share={share}
        entry={entry}
        meta={meta}
      />
    );
  } else {
    const index = steps.findIndex((step) => step.id === selection.id);
    const step = steps[index];
    if (step != null) {
      details = (
        <StepDetails
          key={step.id}
          office={office}
          entry={entry}
          step={step}
          position={index + 1}
          meta={meta}
        />
      );
    }
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0 space-y-8">
        <div ref={map}>
          <OfficeTrail
            steps={steps}
            awards={entry.awards}
            selection={selection}
            onSelect={select}
          />
        </div>
        <OfficeTabs office={office} entry={entry} meta={meta} />
      </div>
      <DetailsPanel open={open} onClose={close}>
        {details}
      </DetailsPanel>
    </div>
  );
}
