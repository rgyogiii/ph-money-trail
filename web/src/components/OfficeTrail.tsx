import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import {
  type OfficeRecord,
  type OfficeYear,
} from "@ph-money-trail/pipeline/model/records";
import { useState } from "react";
import { loadAwards } from "../data/load";
import { useResource } from "../hooks";
import { hrefOf } from "../lib/route";
import { type TrailStep } from "../lib/trail";
import { countOf } from "../lib/words";
import { AwardList } from "./AwardList";
import { KnownAmount } from "./facts";
import { Button, ErrorNote, Loading, RecordList, TextLink } from "./ui";

/** How many contractors the step "Who got it" lists. */
const CONTRACTORS_SHOWN = 10;

/** The awards of one PhilGEPS office in one year. They load when the visitor asks for them. */
function YearAwards({ officeId, year }: { officeId: string; year: number }) {
  const awards = useResource(`awards:${officeId}:${year}`, () =>
    loadAwards(officeId, year),
  );
  if (awards.status === "loading") return <Loading />;
  if (awards.status === "error") return <ErrorNote message={awards.message} />;
  return <AwardList rows={awards.data} />;
}

/** The part of the step "Who got it" below its amount: the contractors and the awards. */
function WhoGotIt({
  office,
  entry,
}: {
  office: OfficeRecord;
  entry: OfficeYear | null;
}) {
  const [showAwards, setShowAwards] = useState(false);
  const awards = entry?.awards ?? null;
  if (entry == null || awards == null || awards.count === 0) return null;
  // A budget agency sums its member offices, so only a PhilGEPS office has a file of its own awards.
  const ownAwards = office.id.startsWith("o-");
  const graph = hrefOf({
    view: "graph",
    kind: "office",
    id: office.id,
    year: entry.year,
  });
  return (
    <div className="space-y-3">
      <h4 className="text-sm font-semibold">
        The contractors with the largest sums
      </h4>
      <RecordList
        empty="No award of the year names a contractor."
        rows={awards.top.slice(0, CONTRACTORS_SHOWN).map((share) => ({
          key: share.id,
          href: hrefOf({ view: "contractor", id: share.id }),
          name: share.name,
          note: countOf(share.count, "award"),
          value: formatPesos(share.total),
        }))}
      />
      <p className="text-sm">
        <TextLink href={graph}>See these contractors as a graph</TextLink>
      </p>
      {ownAwards && !showAwards && (
        <Button onClick={() => setShowAwards(true)}>
          Show the {countOf(awards.count, "award")} of {entry.year}
        </Button>
      )}
      {ownAwards && showAwards && (
        <YearAwards officeId={office.id} year={entry.year} />
      )}
      {!ownAwards && (
        <>
          <h4 className="text-sm font-semibold">The largest awards</h4>
          <AwardList rows={awards.largest} />
        </>
      )}
    </div>
  );
}

/** The five steps of an office's trail, in their order. Each step is an amount with its source, or an unknown. */
export function OfficeTrail({
  office,
  entry,
  steps,
}: {
  office: OfficeRecord;
  /** The year of the record that the trail shows, or `null` when the record has no such year. */
  entry: OfficeYear | null;
  steps: ReadonlyArray<TrailStep>;
}) {
  return (
    <ol className="space-y-4">
      {steps.map((step, index) => (
        <li
          key={step.id}
          className="space-y-2 rounded-2xl border border-line p-4"
          data-testid={`step-${step.id}`}
        >
          <h3 className="font-semibold">
            <span className="text-muted">Step {index + 1} of 5.</span>{" "}
            {step.title}
          </h3>
          <p className="text-sm text-muted">{step.question}</p>
          <KnownAmount label={step.title.toLowerCase()} amount={step.amount} />
          {step.note != null && <p className="text-sm">{step.note}</p>}
          {step.id === "who" && <WhoGotIt office={office} entry={entry} />}
          {step.id === "built" && office.hasProjects && (
            <p className="text-sm">
              <TextLink href={hrefOf({ view: "projects" })}>
                See the DPWH projects by implementing office
              </TextLink>
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
