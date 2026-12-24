/** The panel beside the map of an office's trail. It shows the step or the contractor that the visitor picked. */
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import {
  formatPercent,
  formatPesos,
} from "@ph-money-trail/pipeline/model/format";
import {
  type ContractorShare,
  type OfficeRecord,
  type OfficeYear,
} from "@ph-money-trail/pipeline/model/records";
import { type ReactNode, useEffect, useRef } from "react";
import { loadContractor } from "../data/load";
import { useResource } from "../hooks";
import { caseFromContractor, caseFromStep } from "../lib/caseBuilders";
import { hrefOf, type RouteOrigin } from "../lib/route";
import { contractorAnswer } from "../lib/sentences";
import { type TrailStep } from "../lib/trail";
import { countOf } from "../lib/words";
import { KnownAmount, SourceNote } from "./facts";
import { PinToCase } from "./PinToCase";
import { ButtonLink, ErrorNote, Loading, RecordList, TextLink } from "./ui";

/** How many offices the panel lists for a contractor. The contractor's page has the rest. */
const OFFICES_SHOWN = 5;

/** The frame of the panel: a column beside the map on a wide screen, and a sheet at the bottom of a small one. */
export function DetailsPanel({
  open,
  onClose,
  children,
}: {
  /** Whether the sheet of a small screen shows. A wide screen always shows the panel. */
  open: boolean;
  onClose(): void;
  children: ReactNode;
}) {
  const close = useRef<HTMLButtonElement>(null);

  // A sheet that covers the page takes the focus. On a wide screen the button is hidden and cannot take it.
  useEffect(() => {
    if (open) close.current?.focus({ preventScroll: true });
  }, [open]);

  return (
    <aside
      aria-label="Details"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      className={`card space-y-4 overflow-y-auto p-5 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-10 max-lg:max-h-[75dvh] max-lg:rounded-b-none max-lg:border-x-0 max-lg:border-b-0 max-lg:shadow-2xl lg:sticky lg:top-6 lg:row-span-2 lg:max-h-[calc(100dvh-3rem)] ${open ? "" : "max-lg:hidden"}`}
    >
      <div className="flex justify-end lg:hidden">
        <button
          ref={close}
          type="button"
          onClick={onClose}
          className="text-sm font-medium text-accent underline"
        >
          Close the details
        </button>
      </div>
      {children}
    </aside>
  );
}

/** The title of what the panel shows, with a small line above it that says what kind of thing it is. */
export function PanelTitle({ about, title }: { about: string; title: string }) {
  return (
    <div>
      <p className="text-sm font-medium text-muted">{about}</p>
      <h2 className="text-xl font-semibold wrap-anywhere">{title}</h2>
    </div>
  );
}

/** One step of the trail: its question, its amount with the source, and where to look next. */
export function StepDetails({
  office,
  entry,
  step,
  position,
  meta,
}: {
  office: OfficeRecord;
  entry: OfficeYear;
  step: TrailStep;
  /** The place of the step in the trail, from 1. */
  position: number;
  meta: BuildMeta;
}) {
  const year = entry.year;
  const hasGraph = step.id === "who" && (entry.awards?.top.length ?? 0) > 0;
  return (
    <>
      <PanelTitle about={`Step ${position} of 5`} title={step.title} />
      <p className="text-sm text-muted">{step.question}</p>
      <KnownAmount label={step.title.toLowerCase()} amount={step.amount} />
      {step.note != null && <p className="text-sm">{step.note}</p>}
      {hasGraph && (
        <p className="text-sm">
          <TextLink
            href={hrefOf({
              view: "graph",
              kind: "office",
              id: office.id,
              year,
            })}
          >
            See its contractors as a graph
          </TextLink>
        </p>
      )}
      {step.id === "built" && office.hasProjects && (
        <p className="text-sm">
          <TextLink href={hrefOf({ view: "projects" })}>
            See the DPWH projects by implementing office
          </TextLink>
        </p>
      )}
      <PinToCase
        make={(context) => caseFromStep(office, year, step, context)}
        meta={meta}
      />
    </>
  );
}

/** What the records say about the contractor across every office. */
function ContractorRecordParts({ id, meta }: { id: string; meta: BuildMeta }) {
  const contractor = useResource(`contractor:${id}`, () => loadContractor(id));
  if (contractor.status === "loading") return <Loading />;
  if (contractor.status === "error") {
    return <ErrorNote message={contractor.message} />;
  }
  const record = contractor.data;
  if (record == null) return null;
  return (
    <>
      <PinToCase
        make={(context) => caseFromContractor(record, context)}
        meta={meta}
      />
      <div className="space-y-2 border-t border-line pt-4 text-sm">
        <h3 className="font-semibold">Across the government</h3>
        {contractorAnswer(record).map((sentence) => (
          <p key={sentence}>{sentence}</p>
        ))}
        {record.flagCount > 0 && (
          <p>
            Its page shows {countOf(record.flagCount, "pattern")}. A pattern is
            not a finding.
          </p>
        )}
      </div>
      {record.offices.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">
            Offices that gave it the most
          </h3>
          <RecordList
            inCard
            empty="No office."
            rows={record.offices.slice(0, OFFICES_SHOWN).map((office) => ({
              key: office.id,
              href: hrefOf({ view: "office", id: office.id, year: null }),
              name: office.name,
              value: office.total > 0 ? formatPesos(office.total) : "? Unknown",
            }))}
          />
        </div>
      )}
    </>
  );
}

/** One contractor of the map: what it received from this office, then what it received from every office. */
export function ContractorDetails({
  share,
  entry,
  meta,
  origin,
  children,
}: {
  share: ContractorShare;
  entry: OfficeYear;
  meta: BuildMeta;
  /** The office page that shows the panel, so the contractor's page can lead back to it. */
  origin?: RouteOrigin;
  /** More links, below the link to the contractor's page. */
  children?: ReactNode;
}) {
  const total = entry.awards?.total ?? 0;
  return (
    <>
      <PanelTitle about="Contractor" title={share.name} />
      <div>
        {/* A sum of 0 means that no award has an amount. */}
        <p className="text-3xl font-semibold">
          {share.total > 0 ? formatPesos(share.total) : "? Unknown"}
        </p>
        <p className="text-sm text-muted">
          From this office in {entry.year}, in {countOf(share.count, "award")}.
          {total > 0 &&
            share.total > 0 &&
            ` That is ${formatPercent(share.total / total)} of the value of the year's awards.`}
        </p>
      </div>
      <SourceNote
        source="philgeps"
        date={meta.sources.philgeps?.retrieved ?? ""}
        method={`Sum of the contract amounts of its awards from this office in ${entry.year}`}
      />
      <ButtonLink
        href={hrefOf({ view: "contractor", id: share.id, from: origin })}
      >
        Open its page
      </ButtonLink>
      {children}
      <ContractorRecordParts id={share.id} meta={meta} />
    </>
  );
}
