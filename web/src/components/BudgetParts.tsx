/** The parts of a department's budget at a glance: a map of the largest ones, then a list of every one. */
import { useRef } from "react";
import { pesosOrUnknown } from "../lib/keyFigures";
import { type BudgetPart } from "../lib/overview";
import { paidWords } from "../lib/words";
import { AmountItem } from "./AmountList";
import { BudgetMapSection } from "./BudgetMapSection";
import { PaidBar } from "./bars";

/** The map of a budget and the list of its parts. */
export function BudgetParts({
  parts,
  listTitle,
}: {
  /** The parts, largest budget first. */
  parts: ReadonlyArray<BudgetPart>;
  /** The title of the full list. */
  listTitle: string;
}) {
  const listHeading = useRef<HTMLHeadingElement>(null);
  return (
    <>
      <BudgetMapSection
        parts={parts}
        fullList={{ show: () => listHeading.current?.focus() }}
      />
      <section className="space-y-3">
        <h2
          ref={listHeading}
          tabIndex={-1}
          className="scroll-mt-6 text-lg font-semibold"
        >
          {listTitle}
        </h2>
        <p className="text-sm text-muted">
          The largest budget comes first. A bar shows how much of the assigned
          money was paid out.
        </p>
        <ul
          aria-label={listTitle}
          className="card grid gap-x-4 p-2 lg:grid-cols-2"
        >
          {parts.map(({ id, name, href, budget, spent }) => (
            <AmountItem
              key={id}
              name={name}
              href={href}
              value={pesosOrUnknown(budget)}
              bar={<PaidBar share={spent} />}
              barNote={paidWords(spent)}
            />
          ))}
        </ul>
      </section>
    </>
  );
}
