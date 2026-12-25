import { type ReactNode, useMemo, useState } from "react";
import { useShowMore } from "../hooks";
import { type AmountRow, type SortKey, sortRows } from "../lib/amountRows";
import { pesosOrUnknown } from "../lib/keyFigures";
import { countOf } from "../lib/words";
import { AmountBar } from "./bars";
import { Picker } from "./Picker";
import { Button } from "./ui";

/** How many rows a list shows first, and how many each "Show more" adds. */
const STEPS = { first: 50, more: 200 } as const;

/** One row of a list of amounts: the name and the amount, then a bar with a few words beside it. */
export function AmountItem({
  name,
  href,
  value,
  bar,
  barNote = null,
  note = null,
  tag = null,
}: {
  name: string;
  href: string;
  /** The amount in words. */
  value: string;
  bar: ReactNode;
  /** The words beside the bar. */
  barNote?: string | null;
  /** A second line under the name. */
  note?: string | null;
  /** A mark after the name. */
  tag?: ReactNode;
}) {
  return (
    <li className="relative flex flex-col rounded-xl p-3 text-sm focus-within:bg-panel hover:bg-panel">
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0 wrap-anywhere">
          <a
            href={href}
            // The link covers the row, so its focus ring goes around the row and not around the name.
            className="font-medium outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-ink"
          >
            {name}
          </a>{" "}
          {tag}
          {note != null && <p className="text-xs text-muted">{note}</p>}
        </div>
        <span className="shrink-0 font-semibold">{value}</span>
      </div>
      {/* The bars of two neighbours stay on one line when only one name wraps. */}
      <div className="mt-auto flex items-center gap-3 pt-1.5">
        <div className="grow">{bar}</div>
        {barNote != null && (
          <span className="w-32 shrink-0 text-right text-xs text-muted">
            {barNote}
          </span>
        )}
      </div>
    </li>
  );
}

function largestOf(rows: ReadonlyArray<AmountRow>): number {
  let largest = 0;
  for (const { amount } of rows) {
    if (amount != null && amount > largest) largest = amount;
  }
  return largest;
}

/** A list of records with a bar for each amount, and a choice of the order. */
export function AmountList({
  label,
  rows,
  noun,
  nouns,
  countNoun = null,
  sorts = [],
  filter = null,
  caption,
  empty,
}: {
  /** The name of the list, for a screen reader. */
  label: string;
  /** The rows, in any order. */
  rows: ReadonlyArray<AmountRow>;
  /** The word for one row, for example "place". */
  noun: string;
  /** The plural of `noun`, when it is not the noun with an `s`. */
  nouns?: string;
  /** The word for one of the records that a row counts, or `null` for rows with no count. */
  countNoun?: string | null;
  /** The orders to offer. The first one is the default. An empty list offers no choice and keeps the largest first. */
  sorts?: ReadonlyArray<{ id: SortKey; title: string }>;
  /** A filter of the page, which stands beside the choice of the order. */
  filter?: ReactNode;
  /** What the amounts are, in one sentence. */
  caption: string;
  /** The words when the list has no rows. */
  empty: string;
}) {
  const [picked, setPicked] = useState<SortKey>(sorts[0]?.id ?? "amount");
  const { limit, list, showMore } = useShowMore<HTMLUListElement>(STEPS.first);
  const sorted = useMemo(() => sortRows(rows, picked), [rows, picked]);
  const largest = useMemo(() => largestOf(rows), [rows]);

  function choose(id: string) {
    const next = sorts.find((sort) => sort.id === id);
    if (next != null) setPicked(next.id);
  }

  return (
    <div className="space-y-3">
      {(sorts.length > 0 || filter != null) && (
        <div className="flex flex-wrap items-end gap-3">
          {filter}
          {sorts.length > 0 && (
            <Picker
              label="Sort by"
              value={picked}
              options={sorts}
              onChange={choose}
            />
          )}
        </div>
      )}
      <p className="text-sm text-muted">
        {caption} A longer bar is a larger amount.
      </p>
      {sorted.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ul
          ref={list}
          aria-label={label}
          className="card grid gap-x-4 p-2 lg:grid-cols-2"
        >
          {sorted.slice(0, limit).map((row) => (
            <AmountItem
              key={row.id}
              name={row.name}
              href={row.href}
              note={row.note}
              value={pesosOrUnknown(row.amount)}
              bar={<AmountBar amount={row.amount} largest={largest} />}
              barNote={
                row.count == null || countNoun == null
                  ? null
                  : countOf(row.count, countNoun)
              }
            />
          ))}
        </ul>
      )}
      {sorted.length > limit && (
        <Button onClick={() => showMore(limit + STEPS.more)}>
          Show more of the {countOf(sorted.length, noun, nouns)}
        </Button>
      )}
    </div>
  );
}
