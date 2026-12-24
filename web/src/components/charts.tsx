import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import { type ContractorRecord } from "@ph-money-trail/pipeline/model/records";
import { useMemo } from "react";
import { barLength } from "../lib/trailMap";
import { countOf } from "../lib/words";

/** The sum of one year's awards. */
type YearSum = ContractorRecord["years"][number];

/** The year with the largest sum, or `null` when no year has an amount. */
function largestOf(years: ReadonlyArray<YearSum>): YearSum | null {
  let largest: YearSum | null = null;
  for (let i = 0, len = years.length; i < len; i++) {
    const entry = years[i];
    if (entry != null && entry.total > (largest?.total ?? 0)) largest = entry;
  }
  return largest;
}

/** Shows the newest years first when the columns are wider than the screen. */
function scrollToEnd(list: HTMLUListElement | null) {
  if (list != null) list.scrollLeft = list.scrollWidth;
}

/** One column on the common baseline. Its name states the amount, because the page shows only the year below it. */
function YearColumn({
  entry,
  largest,
  selected,
  onSelect,
}: {
  entry: YearSum;
  /** The largest sum of all years. */
  largest: number;
  selected: boolean;
  onSelect(): void;
}) {
  const { year, total, count } = entry;
  // A sum of 0 means that no award of the year has an amount.
  const amount = total > 0 ? formatPesos(total) : "? Unknown";
  const label = `${year}: ${amount}, ${countOf(count, "award")}`;
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      title={label}
      onClick={onSelect}
      className={`-outline-offset-2 w-full rounded-lg border p-0.5 hover:bg-panel ${selected ? "border-accent" : "border-transparent"}`}
    >
      <span className="flex h-28 items-end justify-center border-b border-line">
        {total > 0 ? (
          <span
            // The column stands on the baseline, so only its top is round.
            className="w-full max-w-12 rounded-t-sm bg-accent"
            style={{ height: barLength(total / largest) }}
          />
        ) : (
          <span className="pb-1 text-sm font-semibold text-muted">?</span>
        )}
      </span>
      <span className="mt-1 block text-center text-xs text-muted">{year}</span>
    </button>
  );
}

/** The sums of the years as columns, oldest first. A click on a column picks its year for the details panel. */
export function YearColumns({
  title,
  years,
  selectedYear,
  onSelect,
}: {
  title: string;
  /** The sums, newest first, as the record holds them. */
  years: ReadonlyArray<YearSum>;
  /** The year in the panel, or `null`. */
  selectedYear: number | null;
  onSelect(year: number): void;
}) {
  const largest = useMemo(() => largestOf(years), [years]);
  return (
    <div className="space-y-3 border-t border-line pt-5">
      <div>
        <h3 className="font-semibold">{title}</h3>
        {largest != null && (
          <p className="text-sm text-muted">
            The largest sum is {formatPesos(largest.total)}, in {largest.year}.
          </p>
        )}
      </div>
      <ul
        ref={scrollToEnd}
        aria-label={title}
        className="flex overflow-x-auto pb-1"
      >
        {years.toReversed().map((entry) => (
          // The least width fits four digits. More years than that scroll sideways.
          <li key={entry.year} className="min-w-8 flex-1">
            <YearColumn
              entry={entry}
              largest={largest?.total ?? 0}
              selected={entry.year === selectedYear}
              onSelect={() => onSelect(entry.year)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
