import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import { type MouseEvent, type ReactNode } from "react";
import { type BudgetMapLayout, type MapShape } from "../lib/budgetMap";
import { type BudgetPart } from "../lib/overview";
import { type Box } from "../lib/treemap";
import { paidWords } from "../lib/words";
import { PaidBar } from "./bars";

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
        className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-card hover:border-accent hover:bg-panel"
      >
        {children}
      </a>
    </li>
  );
}

function PartBox({ part, box }: { part: BudgetPart; box: Box }) {
  const { name, budget, spent, href } = part;
  const amount = formatPesos(budget ?? 0);
  const paid = spent == null ? "amount paid out unknown" : paidWords(spent);
  return (
    <MapBox box={box} href={href} label={`${name}: ${amount}, ${paid}`}>
      <span className="map-name font-medium">{name}</span>
      <span className="map-amount font-semibold">{amount}</span>
      <span className="map-paid mt-auto space-y-1 pt-1">
        <span className="block text-xs text-muted">{paidWords(spent)}</span>
        <PaidBar share={spent} />
      </span>
    </MapBox>
  );
}

/** Where the full list of the parts stands: on a page of its own, or on the page of the map. */
export type FullList =
  | { href: string }
  /** Moves the focus to the list. */
  | { show(): void };

/** The largest parts of a budget as boxes, whose areas follow the budgets, with one box for the rest. */
export function BudgetMap({
  layout,
  shape,
  fullList,
}: {
  layout: BudgetMapLayout;
  /** The shape that the layout was made for. */
  shape: MapShape;
  /** Where the box for the rest leads. */
  fullList: FullList;
}) {
  const { boxes, rest } = layout;
  const height = shape === "tall" ? "h-[36rem]" : "h-[28rem]";

  function showRest(event: MouseEvent) {
    if ("href" in fullList) return;
    // The list is on this page, so the address stays.
    event.preventDefault();
    fullList.show();
  }

  return (
    <ul aria-label="Map of the budget" className={`relative -m-0.5 ${height}`}>
      {boxes.map(({ part, box }) => (
        <PartBox key={part.id} part={part} box={box} />
      ))}
      {rest != null && (
        <MapBox
          box={rest.box}
          href={"href" in fullList ? fullList.href : window.location.hash}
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
