import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { type ContractorRecord } from "@ph-money-trail/pipeline/model/records";
import { type ReactNode } from "react";
import { retrievedOf } from "../caseActions";
import { caseFromContractorPart } from "../lib/caseBuilders";
import { type ContractorSelection, partOf } from "../lib/contractorMap";
import { PanelTitle } from "./DetailsPanel";
import { KnownAmount } from "./facts";
import { PinToCase } from "./PinToCase";
import { LinkNote } from "./record";

/** What the panel shows for one part of a contractor's record: a step, a year or an office. */
export function PartDetails({
  contractor,
  selection,
  meta,
  children,
}: {
  contractor: ContractorRecord;
  selection: ContractorSelection;
  meta: BuildMeta;
  /** The links to other pages, between the facts and the pin. */
  children: ReactNode;
}) {
  const part = partOf(contractor, selection, retrievedOf(meta));
  if (part == null) return null;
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
      {children}
      {part.amount != null && (
        <PinToCase
          make={(context) => caseFromContractorPart(contractor, part, context)}
          meta={meta}
        />
      )}
    </>
  );
}
