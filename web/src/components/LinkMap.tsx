/** The map of a graph: one record, the records that its awards link it to, and a line to each one. */
import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import { lineWidth, rowMiddle } from "../lib/linkMap";
import { topShareOf } from "../lib/trailMap";
import { countOf } from "../lib/words";
import { togetherNote } from "./BarList";
import { SelectButton } from "./ui";

/** One linked record, with the awards behind the link. */
interface LinkRow {
  id: string;
  name: string;
  /** The sum in pesos. It is 0 when no award has an amount. */
  total: number;
  /** The count of awards. */
  count: number;
}

/** A curve from the record on the left to a row on the right. */
function fanPath(y: number): string {
  return `M0 50 C50 50 50 ${y} 100 ${y}`;
}

/** A line down from the record above the rows, with a turn into the row. */
function railPath(y: number): string {
  return `M30 0 V${y - 2} Q30 ${y} 60 ${y} H100`;
}

/** A tint with no transparency, so lines that lie on each other do not add up to the colour of the picked one. */
const FAINT =
  "stroke-[color-mix(in_srgb,var(--color-accent)_35%,var(--color-surface))]";

/** The line to one row. */
function Line({
  path,
  width,
  selected,
}: {
  path: string;
  /** The thickness in pixels, or `null` for an unknown sum. */
  width: number | null;
  selected: boolean;
}) {
  let colour = FAINT;
  if (selected) colour = "stroke-accent";
  else if (width == null) colour = "stroke-muted";
  return (
    <path
      d={path}
      fill="none"
      className={colour}
      strokeWidth={width ?? 2}
      strokeDasharray={width == null ? "3 5" : undefined}
      // The drawing stretches to its box, and the thickness must stay in pixels.
      vectorEffect="non-scaling-stroke"
    />
  );
}

/** The lines to all rows. They repeat what the rows say, so a screen reader skips them. */
function Lines({
  rows,
  selectedId,
  pathOf,
  className,
}: {
  rows: ReadonlyArray<LinkRow>;
  selectedId: string;
  /** Draws the line to the height `y` of its row, in percent. */
  pathOf(y: number): string;
  className: string;
}) {
  const largest = rows[0]?.total ?? 0;
  const lines = rows.map((row, index) => ({
    id: row.id,
    path: pathOf(rowMiddle(index, rows.length)),
    width: lineWidth(row.total, largest),
  }));
  // An SVG draws in the order of its elements, so the picked line comes last and lies on top.
  lines.sort(
    (a, b) => Number(a.id === selectedId) - Number(b.id === selectedId),
  );
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className={`absolute inset-0 size-full ${className}`}
    >
      {lines.map(({ id, path, width }) => (
        <Line key={id} path={path} width={width} selected={id === selectedId} />
      ))}
    </svg>
  );
}

/** One linked record. A click shows it in the details panel. */
function LinkButton({
  row,
  selected,
  onSelect,
}: {
  row: LinkRow;
  selected: boolean;
  onSelect(): void;
}) {
  return (
    <SelectButton selected={selected} onClick={onSelect}>
      <span className="my-auto block w-full items-baseline justify-between gap-3 sm:flex">
        {/* The name wraps: many offices differ only in the last words of a long name. */}
        <span className="block min-w-0 font-medium wrap-anywhere">
          {row.name}
        </span>
        <span className="flex shrink-0 items-baseline justify-between gap-3 sm:block sm:text-right">
          <span className="block font-semibold">
            {row.total > 0 ? formatPesos(row.total) : "? Unknown"}
          </span>
          <span className="block text-xs text-muted">
            {countOf(row.count, "award")}
          </span>
        </span>
      </span>
    </SelectButton>
  );
}

/** The map: the record on the left, or above on a small screen, and its linked records as buttons. */
export function LinkMap<Row extends LinkRow>({
  title,
  name,
  rows,
  total,
  whole,
  selectedId,
  onSelect,
}: {
  title: string;
  /** The name of the record in the centre. */
  name: string;
  /** The linked records, largest sum first. */
  rows: ReadonlyArray<Row>;
  /** The whole sum that the rows are a part of. */
  total: number;
  /** What the whole sum is, for example "the year's awards". */
  whole: string;
  /** The id of the record in the panel. */
  selectedId: string;
  onSelect(row: Row): void;
}) {
  const together = togetherNote(
    rows.length,
    topShareOf({ top: rows, total }),
    whole,
  );
  const hasUnknown = rows.some((row) => row.total <= 0);
  return (
    <section className="space-y-5 rounded-3xl border border-line p-4 sm:p-5">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{title}</h2>
        {together != null && <p className="text-sm text-muted">{together}</p>}
        <p className="text-sm text-muted">
          A thicker line is a larger sum. A line shows awards in the records and
          nothing else.
        </p>
        {hasUnknown && (
          <p className="text-sm text-muted">
            A dashed line has no known amount.
          </p>
        )}
      </div>
      <div className="grid grid-cols-[2rem_minmax(0,1fr)] text-sm sm:grid-cols-[minmax(0,10rem)_minmax(4rem,1fr)_minmax(0,3fr)]">
        <p className="self-center rounded-2xl bg-panel p-3 font-semibold wrap-anywhere max-sm:col-span-2">
          {name}
        </p>
        <div className="relative">
          <Lines
            rows={rows}
            selectedId={selectedId}
            pathOf={railPath}
            className="sm:hidden"
          />
          <Lines
            rows={rows}
            selectedId={selectedId}
            pathOf={fanPath}
            className="max-sm:hidden"
          />
        </div>
        {/* Equally tall rows with no gap between them, because the lines end at the middle of each row. */}
        <ul aria-label={title} className="grid auto-rows-fr">
          {rows.map((row) => (
            <li key={row.id} className="min-w-0">
              <LinkButton
                row={row}
                selected={row.id === selectedId}
                onSelect={() => onSelect(row)}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
