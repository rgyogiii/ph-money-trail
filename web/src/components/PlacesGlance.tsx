import { type PlaceRecord } from "@ph-money-trail/pipeline/model/files";
import {
  formatCount,
  formatPercent,
} from "@ph-money-trail/pipeline/model/format";
import { type ReactNode, useId, useMemo } from "react";
import { sortRows } from "../lib/amountRows";
import { pesosOrUnknown } from "../lib/keyFigures";
import { placeRow, placeTotals } from "../lib/places";
import { countOf } from "../lib/words";
import { AmountItem } from "./AmountList";
import { AmountBar } from "./bars";
import { Button } from "./ui";

/** How many of the largest places the card lists. */
const LISTED = 3;

/** The build adds an office to a place only if its record has a province, so the sums are not the totals of all awards. */
const COVERAGE =
  "These figures cover only the offices whose province PhilGEPS states. The main offices of many departments, such as DPWH, state none, so their awards are not counted here.";

function Figure({
  label,
  note = null,
  children,
}: {
  label: string;
  /** The words under the figure. */
  note?: string | null;
  children: ReactNode;
}) {
  return (
    // On a phone the figures stand in pairs, and the last one takes the whole row.
    <div className="last:col-span-2 sm:last:col-span-1">
      <dt className="text-sm font-medium text-muted">{label}</dt>
      <dd className="text-xl font-semibold">
        {children}
        {note != null && (
          <span className="block text-sm font-normal text-muted"> {note}</span>
        )}
      </dd>
    </div>
  );
}

/** The sums over every place and the largest places, for a visitor who has no name in mind. */
export function PlacesGlance({
  places,
  onShowAll,
}: {
  /** Every place, in any order. */
  places: ReadonlyArray<PlaceRecord>;
  /** Opens the full list, or `null` when it is open. */
  onShowAll: (() => void) | null;
}) {
  const titleId = useId();
  const sorted = useMemo(
    () => sortRows(places.map(placeRow), "amount"),
    [places],
  );
  const { awards, offices } = useMemo(() => placeTotals(places), [places]);
  const largest = sorted[0]?.amount ?? 0;
  let share = pesosOrUnknown(null);
  let shareOwner: string | null = null;
  if (awards != null && sorted[0] != null) {
    share = formatPercent(largest / awards);
    shareOwner = sorted[0].name;
  }

  return (
    <section aria-labelledby={titleId} className="card space-y-4 p-5 sm:p-6">
      <h2 id={titleId} className="text-lg font-semibold">
        At a glance
      </h2>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Figure label="Awards">{pesosOrUnknown(awards)}</Figure>
        <Figure label="Offices">{formatCount(offices)}</Figure>
        <Figure label="Largest share" note={shareOwner}>
          {share}
        </Figure>
      </dl>
      <p className="text-sm text-muted">{COVERAGE}</p>
      {sorted.length > 0 && (
        // The rows reach into the padding of the card, so their words line up with the words around the list.
        <ul aria-label="Largest places" className="-mx-3">
          {sorted.slice(0, LISTED).map((row) => (
            <AmountItem
              key={row.id}
              name={row.name}
              href={row.href}
              note={row.note}
              value={pesosOrUnknown(row.amount)}
              bar={<AmountBar amount={row.amount} largest={largest} />}
              barNote={countOf(row.count ?? 0, "office")}
            />
          ))}
        </ul>
      )}
      {onShowAll != null && sorted.length > LISTED && (
        <Button onClick={onShowAll}>
          Show all {countOf(sorted.length, "place")}
        </Button>
      )}
    </section>
  );
}
