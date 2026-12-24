/** The charts. A screen shows one chart at most, with one sentence that says what it shows. */
import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import { useMemo } from "react";

/** One column: a label and an amount in pesos. */
export interface ChartValue {
  /** The label of the mark. */
  label: string;
  /** The amount in pesos. */
  value: number;
}

function summaryOf(values: ReadonlyArray<ChartValue>): string {
  const parts: Array<string> = [];
  for (let i = 0, len = values.length; i < len; i++) {
    const item = values[i];
    if (item != null) parts.push(`${item.label} ${formatPesos(item.value)}`);
  }
  return parts.join(", ");
}

function largestOf(values: ReadonlyArray<ChartValue>): number {
  let largest = 0;
  for (let i = 0, len = values.length; i < len; i++) {
    const value = values[i]?.value ?? 0;
    if (value > largest) largest = value;
  }
  return largest;
}

/** Columns from one baseline, one for each year. The value of a column shows when the pointer rests on it. */
export function ColumnChart({
  title,
  values,
}: {
  /** What the chart shows, for a screen reader. */
  title: string;
  /** The amounts, oldest first. */
  values: ReadonlyArray<ChartValue>;
}) {
  const largest = useMemo(() => largestOf(values), [values]);
  if (values.length === 0 || largest <= 0) {
    return <p className="text-sm text-muted">No amount to draw.</p>;
  }
  // A long row of years shows every other label, so the labels do not touch.
  const step = values.length > 14 ? 2 : 1;
  return (
    <div className="space-y-1">
      <p className="text-sm font-medium" aria-hidden="true">
        Largest year: {formatPesos(largest)}
      </p>
      <div
        role="img"
        aria-label={`${title}: ${summaryOf(values)}`}
        className="flex h-36 items-end gap-0.5 border-b border-line"
      >
        {values.map((item) => (
          <div
            key={item.label}
            className="flex h-full min-w-0 flex-1 items-end"
            title={`${item.label}: ${formatPesos(item.value)}`}
          >
            <div
              // The column stands on the baseline, so only its top is round.
              className="w-full rounded-t-sm bg-accent hover:bg-ink"
              style={{
                height: `${(item.value / largest) * 100}%`,
                minHeight: item.value > 0 ? 2 : 0,
              }}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-0.5 text-xs text-muted" aria-hidden="true">
        {values.map((item, index) => (
          <span key={item.label} className="min-w-0 flex-1 text-center">
            {index % step === 0 ? item.label.slice(-2) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
