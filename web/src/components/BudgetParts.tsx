/** The parts of a budget at a glance: a map of the largest ones, then a list of every one. */
import { formatPercent } from "@ph-money-trail/pipeline/model/format";
import { useMemo, useRef } from "react";
import { layOutMap } from "../lib/budgetMap";
import { pesosOrUnknown } from "../lib/keyFigures";
import { type BudgetPart } from "../lib/overview";
import { AmountItem } from "./AmountList";
import { BudgetMap } from "./BudgetMap";
import { PaidBar } from "./bars";
import { Section, Tag } from "./ui";

function PartRow({ part, tagFund }: { part: BudgetPart; tagFund: boolean }) {
  const { name, budget, spent, href } = part;
  return (
    <AmountItem
      name={name}
      href={href}
      tag={tagFund && part.isFund && <Tag>Fund</Tag>}
      value={pesosOrUnknown(budget)}
      bar={<PaidBar share={spent} />}
      barNote={
        spent == null ? "paid out: unknown" : `${formatPercent(spent)} paid out`
      }
    />
  );
}

/** The map of a budget and the list of its parts. */
export function BudgetParts({
  parts,
  listTitle,
  tagFunds = false,
}: {
  /** The parts, largest budget first. */
  parts: ReadonlyArray<BudgetPart>;
  /** The title of the full list. */
  listTitle: string;
  /** Whether the list marks the funds. A list that holds only funds needs no marks. */
  tagFunds?: boolean;
}) {
  const listHeading = useRef<HTMLHeadingElement>(null);
  const layout = useMemo(() => layOutMap(parts), [parts]);
  return (
    <>
      {layout != null && (
        // On a narrow screen most boxes have no room for a name, so the list below stands alone there.
        <div className="max-lg:hidden">
          <Section title="The budget as a map">
            <p className="text-sm text-muted">
              A larger box is a larger budget. The bar in a box shows how much
              of its assigned money was paid out. Click a box to go deeper.
            </p>
            <BudgetMap
              layout={layout}
              onMore={() => listHeading.current?.focus()}
            />
          </Section>
        </div>
      )}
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
          {parts.map((part) => (
            <PartRow key={part.id} part={part} tagFund={tagFunds} />
          ))}
        </ul>
      </section>
    </>
  );
}
