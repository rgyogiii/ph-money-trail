/** The working part of a graph page: the map of the links, and the panel with the details of the picked record. */
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import {
  type AwardSummary,
  type ContractorOffice,
  type ContractorRecord,
  type ContractorShare,
  type OfficeRecord,
  type OfficeYear,
} from "@ph-money-trail/pipeline/model/records";
import { MAX_LINKS } from "../lib/linkMap";
import { hrefOf } from "../lib/route";
import { ContractorDetails } from "./DetailsPanel";
import { LinkMap } from "./LinkMap";
import { TextLink } from "./links";
import { PartDetails } from "./PartDetails";
import { ButtonLink } from "./ui";
import { Workspace } from "./Workspace";

/** The graph of an office: the contractors with the largest sums of one year. */
export function OfficeGraph({
  office,
  entry,
  awards,
  first,
  meta,
}: {
  office: OfficeRecord;
  entry: OfficeYear;
  /** The awards of the year. */
  awards: AwardSummary;
  /** The contractor that the panel opens with. */
  first: ContractorShare;
  meta: BuildMeta;
}) {
  return (
    <Workspace
      first={first}
      keyOf={({ id }) => id}
      map={(picked, pick) => (
        <LinkMap
          title="Contractors with the largest sums"
          name={office.name}
          rows={awards.top.slice(0, MAX_LINKS)}
          total={awards.total}
          whole="the year's awards"
          selectedId={picked.id}
          onSelect={pick}
        />
      )}
      details={(share) => (
        <ContractorDetails share={share} entry={entry} meta={meta}>
          <p className="text-sm">
            <TextLink
              href={hrefOf({
                view: "graph",
                kind: "contractor",
                id: share.id,
                year: null,
              })}
            >
              See its offices as a graph
            </TextLink>
          </p>
        </ContractorDetails>
      )}
    />
  );
}

/** The graph of a contractor: the offices that gave it the largest sums over all years. */
export function ContractorGraph({
  contractor,
  first,
  meta,
}: {
  contractor: ContractorRecord;
  /** The office that the panel opens with. */
  first: ContractorOffice;
  meta: BuildMeta;
}) {
  return (
    <Workspace
      first={first}
      keyOf={({ id }) => id}
      map={(picked, pick) => (
        <LinkMap
          title="Offices that gave it the most"
          name={contractor.name}
          rows={contractor.offices.slice(0, MAX_LINKS)}
          total={contractor.total}
          whole="all its awards"
          selectedId={picked.id}
          onSelect={pick}
        />
      )}
      details={({ id, lastYear }) => (
        <PartDetails
          contractor={contractor}
          selection={{ kind: "office", id }}
          meta={meta}
        >
          <ButtonLink href={hrefOf({ view: "office", id, year: null })}>
            Open its page
          </ButtonLink>
          <p className="text-sm">
            {/* The last year with an award to this contractor, so the office's graph has a link to show. */}
            <TextLink
              href={hrefOf({
                view: "graph",
                kind: "office",
                id,
                year: lastYear,
              })}
            >
              See its contractors as a graph
            </TextLink>
          </p>
        </PartDetails>
      )}
    />
  );
}
