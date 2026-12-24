/** The drawing of a trail: its five connected steps, with bars on one scale. */
import { isUnknown } from "@ph-money-trail/pipeline/model/evidence";
import {
  formatPercent,
  formatPesos,
} from "@ph-money-trail/pipeline/model/format";
import { type ReactNode, useMemo } from "react";
import { type TrailStep, type TrailStepId } from "../lib/trail";
import { barLength, type Station, stationsOf } from "../lib/trailMap";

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

/** What one step shows: its bar, its title, its amount and its share of the assigned amount. */
function StepContent({ station }: { station: Station }) {
  const { step, size, ofAssigned } = station;
  const amount = step.amount;
  return (
    <>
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
    </>
  );
}

/** The five steps of a trail, connected in their order. */
export function TrailSteps({
  steps,
  label,
  wrap,
}: {
  steps: ReadonlyArray<TrailStep>;
  /** The name of the list for a screen reader, where no heading names it. */
  label?: string;
  /** Puts the content of a step in its box. The box has 12px of padding and 1px of border, where the links end. */
  wrap(id: TrailStepId, content: ReactNode): ReactNode;
}) {
  const stations = useMemo(() => stationsOf(steps), [steps]);
  return (
    <ol aria-label={label} className="-mx-3 grid gap-1 sm:grid-cols-5 sm:gap-0">
      {stations.map((station, index) => {
        const next = stations[index + 1];
        const id = station.step.id;
        return (
          <li key={id} className="relative min-w-0">
            {wrap(id, <StepContent station={station} />)}
            {next != null && <StepLink from={station} to={next} />}
          </li>
        );
      })}
    </ol>
  );
}
