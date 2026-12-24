import { isUnknown } from "@ph-money-trail/pipeline/model/evidence";
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import {
  type OfficeRecord,
  type OfficeYear,
} from "@ph-money-trail/pipeline/model/records";
import { useMemo } from "react";
import { retrievedOf } from "../caseActions";
import { type TrailStep, trailOf } from "../lib/trail";
import { type Selection } from "../lib/trailMap";
import { ContractorDetails, StepDetails } from "./DetailsPanel";
import { OfficeTabs } from "./OfficeTabs";
import { OfficeTrail } from "./OfficeTrail";
import { Workspace } from "./Workspace";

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
      <ContractorDetails
        share={selection.share}
        entry={entry}
        meta={meta}
        origin={{ id: office.id, year: entry.year }}
      />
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

/** Most offices have no budget data, so the panel opens on the first step that has an amount. */
function firstOf(steps: ReadonlyArray<TrailStep>): Selection {
  const known = steps.find((step) => !isUnknown(step.amount));
  return { kind: "step", id: known?.id ?? "assigned" };
}

function keyOf(selection: Selection): string {
  return selection.kind === "contractor" ? selection.share.id : selection.id;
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
  return (
    <Workspace
      first={firstOf(steps)}
      keyOf={keyOf}
      map={(selection, pick) => (
        <OfficeTrail
          steps={steps}
          awards={entry.awards}
          selection={selection}
          onSelect={pick}
        />
      )}
      details={(selection) => (
        <SelectionDetails
          selection={selection}
          steps={steps}
          office={office}
          entry={entry}
          meta={meta}
        />
      )}
      tabs={<OfficeTabs office={office} entry={entry} meta={meta} />}
    />
  );
}
