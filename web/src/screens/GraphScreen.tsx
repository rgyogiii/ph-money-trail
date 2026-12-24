import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import {
  type ContractorRecord,
  type OfficeRecord,
} from "@ph-money-trail/pipeline/model/records";
import { ContractorGraph, OfficeGraph } from "../components/GraphWorkspace";
import {
  Answer,
  ButtonLink,
  ErrorNote,
  Loading,
  Missing,
} from "../components/ui";
import { loadContractor, loadOffice } from "../data/load";
import { useResource } from "../hooks";
import { graphYear, MAX_LINKS } from "../lib/linkMap";
import { hrefOf } from "../lib/route";
import { graphAnswer } from "../lib/sentences";

/** The kind of the record in the centre of a graph. */
type GraphKind = "office" | "contractor";

/** The top of the page: the question, the answer, and the way back to the page of the record. */
function GraphTop({
  kind,
  name,
  shown,
  year,
  href,
}: {
  kind: GraphKind;
  name: string;
  /** The count of the records that the graph links. */
  shown: number;
  /** The year of the links, or `null` for every year. */
  year: number | null;
  /** The address of the record's page. */
  href: string;
}) {
  const others = kind === "office" ? "contractors" : "offices";
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="max-w-3xl">
        <Answer
          about={name}
          question={`Which ${others} is this ${kind} linked to?`}
          sentences={[graphAnswer(name, kind, shown, year)]}
        />
      </div>
      <ButtonLink href={href}>Back to the page of this {kind}</ButtonLink>
    </div>
  );
}

function OfficePage({
  office,
  year,
  meta,
}: {
  office: OfficeRecord;
  /** The year of the address, or `null` for the year the page picks. */
  year: number | null;
  meta: BuildMeta;
}) {
  const shown = year ?? graphYear(office);
  const entry = office.years.find((item) => item.year === shown) ?? null;
  // A year from the address must be one that the record lists.
  if (shown != null && entry == null) {
    return <Missing what="year of this office" />;
  }
  const awards = entry?.awards ?? null;
  const first = awards?.top[0] ?? null;
  const when = shown == null ? "" : ` in ${shown}`;
  return (
    <>
      <GraphTop
        kind="office"
        name={office.name}
        shown={Math.min(awards?.top.length ?? 0, MAX_LINKS)}
        year={shown}
        href={hrefOf({ view: "office", id: office.id, year: shown })}
      />
      {entry != null && awards != null && first != null ? (
        <OfficeGraph
          key={`${office.id}:${shown}`}
          office={office}
          entry={entry}
          awards={awards}
          first={first}
          meta={meta}
        />
      ) : (
        <p>The records name no contractor for this office{when}.</p>
      )}
    </>
  );
}

function ContractorPage({
  contractor,
  meta,
}: {
  contractor: ContractorRecord;
  meta: BuildMeta;
}) {
  const first = contractor.offices[0] ?? null;
  return (
    <>
      <GraphTop
        kind="contractor"
        name={contractor.name}
        shown={Math.min(contractor.offices.length, MAX_LINKS)}
        year={null}
        href={hrefOf({ view: "contractor", id: contractor.id })}
      />
      {first != null ? (
        <ContractorGraph
          key={contractor.id}
          contractor={contractor}
          first={first}
          meta={meta}
        />
      ) : (
        <p>The records name no office for this contractor.</p>
      )}
    </>
  );
}

/** The graph of one office in one year. A visitor opens it from the page of a record, never as a first screen. */
export function OfficeGraphScreen({
  id,
  year,
  meta,
}: {
  id: string;
  /** The year of the address, or `null` for the year the page picks. */
  year: number | null;
  meta: BuildMeta;
}) {
  const office = useResource(`office:${id}`, () => loadOffice(id));
  if (office.status === "loading") return <Loading />;
  if (office.status === "error") return <ErrorNote message={office.message} />;
  if (office.data == null) return <Missing what="office" />;
  return <OfficePage office={office.data} year={year} meta={meta} />;
}

/** The graph of one contractor over all years. */
export function ContractorGraphScreen({
  id,
  meta,
}: {
  id: string;
  meta: BuildMeta;
}) {
  const contractor = useResource(`contractor:${id}`, () => loadContractor(id));
  if (contractor.status === "loading") return <Loading />;
  if (contractor.status === "error") {
    return <ErrorNote message={contractor.message} />;
  }
  if (contractor.data == null) return <Missing what="contractor" />;
  return <ContractorPage contractor={contractor.data} meta={meta} />;
}
