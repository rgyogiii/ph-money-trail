import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import {
  type ContractorRecord,
  type FlagRecord,
} from "@ph-money-trail/pipeline/model/records";
import { useMemo } from "react";
import { retrievedOf } from "../caseActions";
import { caseFromContractorPart } from "../lib/caseBuilders";
import {
  type ContractorSelection,
  partOf,
  selectionKey,
} from "../lib/contractorMap";
import { hrefOf } from "../lib/route";
import { countOf } from "../lib/words";
import { ContractorMap } from "./ContractorMap";
import { ContractorTabs } from "./ContractorTabs";
import { PanelTitle } from "./DetailsPanel";
import { KnownAmount } from "./facts";
import { PinToCase } from "./PinToCase";
import { LinkNote } from "./record";
import { ButtonLink, TextLink } from "./ui";
import { Workspace } from "./Workspace";

/** What the page opens with. A constant keeps one object for every render. */
const FIRST: ContractorSelection = { kind: "step", id: "awards" };

/** The way to the office's page, and the count of the patterns between the office and the contractor. */
function OfficeLinks({
  officeId,
  flags,
}: {
  officeId: string;
  flags: ReadonlyArray<FlagRecord>;
}) {
  let shared = 0;
  for (let i = 0, len = flags.length; i < len; i++) {
    if (flags[i]?.officeId === officeId) shared += 1;
  }
  return (
    <>
      <ButtonLink href={hrefOf({ view: "office", id: officeId, year: null })}>
        Open its page
      </ButtonLink>
      {shared > 0 && (
        <p className="text-sm">
          The Patterns tab shows {countOf(shared, "pattern")} with this office.
          A pattern is not a finding.
        </p>
      )}
    </>
  );
}

/** What the panel shows for the picked step, year or office. */
function PartDetails({
  contractor,
  selection,
  meta,
}: {
  contractor: ContractorRecord;
  selection: ContractorSelection;
  meta: BuildMeta;
}) {
  const part = partOf(contractor, selection, retrievedOf(meta));
  if (part == null) return null;
  const graph = hrefOf({
    view: "graph",
    kind: "contractor",
    id: contractor.id,
    year: null,
  });
  return (
    <>
      <PanelTitle about={part.about} title={part.title} />
      {part.question != null && (
        <p className="text-sm text-muted">{part.question}</p>
      )}
      {part.amount != null && (
        <KnownAmount label={part.label} amount={part.amount} />
      )}
      {part.note != null && <p className="text-sm">{part.note}</p>}
      {part.link != null && (
        <p className="text-sm">
          <LinkNote link={part.link} />
        </p>
      )}
      {part.key === "awards" && contractor.offices.length > 0 && (
        <p className="text-sm">
          <TextLink href={graph}>See these offices as a graph</TextLink>
        </p>
      )}
      {selection.kind === "office" && (
        <OfficeLinks officeId={selection.id} flags={contractor.flags} />
      )}
      {part.amount != null && (
        <PinToCase
          make={(context) => caseFromContractorPart(contractor, part, context)}
          meta={meta}
        />
      )}
    </>
  );
}

/** The working part of a contractor's page: the map of its record, the details panel and the tabs. */
export function ContractorWorkspace({
  contractor,
  meta,
}: {
  contractor: ContractorRecord;
  meta: BuildMeta;
}) {
  const retrieved = useMemo(() => retrievedOf(meta), [meta]);
  return (
    <Workspace
      first={FIRST}
      keyOf={selectionKey}
      map={(selection, pick) => (
        <ContractorMap
          contractor={contractor}
          selection={selection}
          retrieved={retrieved}
          onSelect={pick}
        />
      )}
      details={(selection) => (
        <PartDetails
          contractor={contractor}
          selection={selection}
          meta={meta}
        />
      )}
      tabs={<ContractorTabs contractor={contractor} meta={meta} />}
    />
  );
}
