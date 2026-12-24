import {
  formatPercent,
  formatPesos,
} from "@ph-money-trail/pipeline/model/format";
import { barLength } from "../lib/trailMap";
import { countOf } from "../lib/words";
import { SelectButton } from "./ui";

/** The sum of the awards between one office and one contractor. */
interface BarRow {
  id: string;
  name: string;
  /** The sum in pesos. It is 0 when no award has an amount. */
  total: number;
  /** The count of awards. */
  count: number;
}

/** Says which share of a sum the rows hold, or gives `null` when there is no sum to share. */
export function togetherNote(
  rowCount: number,
  share: number | null,
  whole: string,
): string | null {
  if (share == null) return null;
  const start = rowCount === 1 ? "It holds" : "Together they hold";
  return `${start} ${formatPercent(share)} of the value of ${whole}.`;
}

/** A list of sums, each with a bar on one scale. A click on a row picks it for the details panel. */
export function BarList<Row extends BarRow>({
  title,
  note,
  rows,
  selectedId,
  onSelect,
}: {
  title: string;
  /** One sentence under the title, or `null`. */
  note: string | null;
  /** The rows, largest sum first. */
  rows: ReadonlyArray<Row>;
  /** The id of the row in the panel, or `null`. */
  selectedId: string | null;
  onSelect(row: Row): void;
}) {
  if (rows.length === 0) return null;
  const largest = rows[0]?.total ?? 0;
  return (
    <div className="space-y-3 border-t border-line pt-5">
      <div>
        <h3 className="font-semibold">{title}</h3>
        {note != null && <p className="text-sm text-muted">{note}</p>}
      </div>
      <ul
        aria-label={title}
        className="-mx-3 grid gap-x-3 text-sm md:grid-cols-2"
      >
        {rows.map((row) => (
          <li key={row.id} className="min-w-0">
            <SelectButton
              selected={row.id === selectedId}
              onClick={() => onSelect(row)}
            >
              <span className="flex items-baseline justify-between gap-3">
                {/* The name wraps: many offices differ only in the last words of a long name. */}
                <span className="min-w-0 font-medium wrap-anywhere">
                  {row.name}
                </span>
                <span className="shrink-0 font-semibold">
                  {row.total > 0 ? formatPesos(row.total) : "? Unknown"}
                </span>
              </span>
              {/* The bars of two neighbours stay on one line when only one name wraps. */}
              <span className="mt-auto flex items-center gap-3 pt-1.5 text-muted">
                <span aria-hidden="true" className="h-1.5 grow">
                  {row.total > 0 && (
                    <span
                      className="block h-full rounded-sm bg-accent/60"
                      style={{ width: barLength(row.total / largest) }}
                    />
                  )}
                </span>
                <span className="w-20 shrink-0 text-right text-xs">
                  {countOf(row.count, "award")}
                </span>
              </span>
            </SelectButton>
          </li>
        ))}
      </ul>
    </div>
  );
}
