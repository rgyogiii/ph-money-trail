/** The map of an office's trail: five connected steps, then the contractors that received the largest sums. */
import { isUnknown } from "@ph-money-trail/pipeline/model/evidence";
import {
  formatPercent,
  formatPesos,
} from "@ph-money-trail/pipeline/model/format";
import { type AwardSummary } from "@ph-money-trail/pipeline/model/records";
import { useMemo } from "react";
import { type TrailStep } from "../lib/trail";
import {
  barLength,
  type Selection,
  type Station,
  stationsOf,
} from "../lib/trailMap";
import { TrailContractors } from "./TrailContractors";
import { SelectButton } from "./ui";

/** The mark of a step on the wide map: a bar as tall as the amount, or a small box for a step with no bar. */
function Mark({ station }: { station: Station }) {
  if (station.size != null) {
    return (
      <span
        className="w-1.5 rounded-sm bg-accent"
        style={{ height: barLength(station.size) }}
      />
    );
  }
  if (isUnknown(station.step.amount)) {
    return (
      <span className="flex size-7 items-center justify-center rounded-lg border border-dashed border-muted text-sm font-semibold text-muted">
        ?
      </span>
    );
  }
  return <span className="size-3 rounded-sm border-2 border-accent" />;
}

/**
 * The link from one step to the next. Between assigned, released and spent it is a band, because it is the same money.
 * The awards come from another source and can be larger than what was paid, so a dashed line leads to them.
 */
function StepLink({ from, to }: { from: Station; to: Station }) {
  const sameMoney = to.step.id === "released" || to.step.id === "spent";
  let shape = (
    <line
      x1="0"
      y1="50"
      x2="100"
      y2="50"
      className="stroke-muted"
      strokeDasharray="3 5"
      vectorEffect="non-scaling-stroke"
    />
  );
  if (sameMoney && from.size != null && to.size != null) {
    // Half of each height, because the band lies around the middle line at 50.
    const start = from.size * 50;
    const end = to.size * 50;
    const top = `M0 ${50 - start} C50 ${50 - start} 50 ${50 - end} 100 ${50 - end}`;
    const bottom = `L100 ${50 + end} C50 ${50 + end} 50 ${50 + start} 0 ${50 + start}Z`;
    shape = <path d={`${top} ${bottom}`} className="fill-accent/20" />;
  }
  // An unknown step has a box of 28px in place of a bar of 6px, so the line starts further right.
  const start = isUnknown(from.step.amount) ? 41 : 19;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="pointer-events-none absolute top-[13px] hidden h-28 sm:block"
      // The next bar starts 13px into the next step: 12px of padding and 1px of border.
      style={{ left: start, width: `calc(100% + ${13 - start}px)` }}
    >
      {shape}
    </svg>
  );
}

/** One step of the map. A click shows its amount, source and details in the panel. */
function StepButton({
  station,
  selected,
  onSelect,
}: {
  station: Station;
  selected: boolean;
  onSelect(): void;
}) {
  const { step, size, ofAssigned } = station;
  const amount = step.amount;
  return (
    <SelectButton
      data-testid={`step-${step.id}`}
      selected={selected}
      onClick={onSelect}
    >
      <span
        aria-hidden="true"
        className="mb-3 hidden h-28 items-center sm:flex"
      >
        <Mark station={station} />
      </span>
      <span className="flex items-baseline justify-between gap-x-3 sm:block">
        <span className="block text-sm font-medium text-muted">
          {step.title}
        </span>
        <span className="block font-semibold xl:text-lg">
          {isUnknown(amount) ? "? Unknown" : formatPesos(amount.value)}
        </span>
      </span>
      {ofAssigned != null && (
        <span className="block text-sm text-muted max-sm:text-right">
          {formatPercent(ofAssigned)} of assigned
        </span>
      )}
      {size != null && (
        <span
          aria-hidden="true"
          className="mt-2 block h-1.5 rounded-sm bg-accent sm:hidden"
          style={{ width: barLength(size) }}
        />
      )}
    </SelectButton>
  );
}

/** The map of the trail. Every step and contractor on it is a button that fills the details panel. */
export function OfficeTrail({
  steps,
  awards,
  selection,
  onSelect,
}: {
  steps: ReadonlyArray<TrailStep>;
  /** The awards of the year, or `null` when the record has none. */
  awards: AwardSummary | null;
  selection: Selection;
  onSelect(selection: Selection): void;
}) {
  const stations = useMemo(() => stationsOf(steps), [steps]);
  const selectedStep = selection.kind === "step" ? selection.id : null;
  const selectedId =
    selection.kind === "contractor" ? selection.share.id : null;
  return (
    <section className="space-y-5 rounded-3xl border border-line p-4 sm:p-5">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">The trail of the money</h2>
        <p className="text-sm text-muted">
          A larger bar is a larger amount. The awards are only those posted on
          PhilGEPS. What it built has no bar, because its sum is of whole
          contracts.
        </p>
      </div>
      <ol className="-mx-3 grid gap-1 sm:grid-cols-5 sm:gap-0">
        {stations.map((station, index) => {
          const next = stations[index + 1];
          const id = station.step.id;
          return (
            <li key={id} className="relative min-w-0">
              <StepButton
                station={station}
                selected={id === selectedStep}
                onSelect={() => onSelect({ kind: "step", id })}
              />
              {next != null && <StepLink from={station} to={next} />}
            </li>
          );
        })}
      </ol>
      {awards != null && (
        <TrailContractors
          awards={awards}
          selectedId={selectedId}
          onSelect={(share) => onSelect({ kind: "contractor", share })}
        />
      )}
    </section>
  );
}
