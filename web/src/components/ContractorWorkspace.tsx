import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import {
  type ContractorRecord,
  type FlagRecord,
} from "@ph-money-trail/pipeline/model/records";
import { useMemo } from "react";
import { retrievedOf } from "../caseActions";
import { type ContractorSelection, selectionKey } from "../lib/contractorMap";
import { hrefOf } from "../lib/route";
import { countOf } from "../lib/words";
import { ContractorMap } from "./ContractorMap";
import { ContractorTabs } from "./ContractorTabs";
import { TextLink } from "./links";
import { PartDetails } from "./PartDetails";
import { ButtonLink } from "./ui";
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

/** The way on from the picked part: from the awards to the graph, and from an office to its page. */
function PartLinks({
  contractor,
  selection,
}: {
  contractor: ContractorRecord;
  selection: ContractorSelection;
}) {
  if (selection.kind === "office") {
    return <OfficeLinks officeId={selection.id} flags={contractor.flags} />;
  }
  const isAwards = selection.kind === "step" && selection.id === "awards";
  if (!isAwards || contractor.offices.length === 0) return null;
  const graph = hrefOf({
    view: "graph",
    kind: "contractor",
    id: contractor.id,
    year: null,
  });
  return (
    <p className="text-sm">
      <TextLink href={graph}>See these offices as a graph</TextLink>
    </p>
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
        <PartDetails contractor={contractor} selection={selection} meta={meta}>
          <PartLinks contractor={contractor} selection={selection} />
        </PartDetails>
      )}
      tabs={<ContractorTabs contractor={contractor} meta={meta} />}
    />
  );
}
