import {
  formatPercent,
  formatPesos,
} from "@ph-money-trail/pipeline/model/format";
import { type MouseEvent, type ReactNode } from "react";
import { type BudgetMapLayout } from "../lib/budgetMap";
import { type BudgetPart } from "../lib/overview";
import { barLength } from "../lib/trailMap";
import { type Box } from "../lib/treemap";

/** How much of the assigned money was paid out, as a bar. It is empty when the share is unknown. */
export function PaidBar({ share }: { share: number | null }) {
  return (
    <span
      aria-hidden="true"
      className="block h-1.5 overflow-hidden rounded-sm bg-line"
    >
      {share != null && (
        <span
          className="block h-full rounded-sm bg-accent/60"
          // An audit report can show more paid out than assigned.
          style={{ width: barLength(Math.min(share, 1)) }}
        />
      )}
    </span>
  );
}

/** One box of the map. Its link fills it, and a box that is too small for its words shows none. */
function MapBox({
  box,
  label,
  href,
  onClick,
  children,
}: {
  box: Box;
  /** The whole text of the box, for a screen reader and for a small box under the mouse. */
  label: string;
  href: string;
  onClick?: (event: MouseEvent) => void;
  children: ReactNode;
}) {
  return (
    <li
      className="map-box absolute p-0.5"
      style={{
        left: `${box.left}%`,
        top: `${box.top}%`,
        width: `${box.width}%`,
        height: `${box.height}%`,
      }}
    >
      <a
        href={href}
        onClick={onClick}
        aria-label={label}
        title={label}
        className="flex h-full flex-col overflow-hidden rounded-xl border border-line bg-card hover:border-accent hover:bg-panel"
      >
        {children}
      </a>
    </li>
  );
}

function PartBox({ part, box }: { part: BudgetPart; box: Box }) {
  const { name, budget, spent, href } = part;
  const amount = formatPesos(budget ?? 0);
  const paid =
    spent == null
      ? "amount paid out unknown"
      : `${formatPercent(spent)} paid out`;
  return (
    <MapBox box={box} href={href} label={`${name}: ${amount}, ${paid}`}>
      <span className="map-name font-medium">{name}</span>
      <span className="map-amount font-semibold">{amount}</span>
      <span className="map-paid mt-auto space-y-1 pt-1">
        <span className="block text-xs text-muted">
          {spent == null ? "paid out: unknown" : paid}
        </span>
        <PaidBar share={spent} />
      </span>
    </MapBox>
  );
}

/** The largest parts of a budget as boxes, whose areas follow the budgets, with one box for the rest. */
export function BudgetMap({
  layout,
  onMore,
}: {
  layout: BudgetMapLayout;
  /** Moves to the full list. */
  onMore(): void;
}) {
  const { boxes, rest } = layout;

  function showRest(event: MouseEvent) {
    // The list is on this page, so the address stays.
    event.preventDefault();
    onMore();
  }

  return (
    <ul aria-label="Map of the budget" className="relative -m-0.5 h-[28rem]">
      {boxes.map(({ part, box }) => (
        <PartBox key={part.id} part={part} box={box} />
      ))}
      {rest != null && (
        <MapBox
          box={rest.box}
          href={window.location.hash}
          onClick={showRest}
          label={`${rest.count} more: ${formatPesos(rest.total)}. Go to the full list`}
        >
          <span className="map-name font-medium">{rest.count} more</span>
          <span className="map-amount font-semibold">
            {formatPesos(rest.total)}
          </span>
        </MapBox>
      )}
    </ul>
  );
}
