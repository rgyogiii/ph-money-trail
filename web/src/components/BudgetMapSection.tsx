import { type ReactNode, useMemo } from "react";
import { useMapShape } from "../hooks";
import { layOutMap } from "../lib/budgetMap";
import { type BudgetPart } from "../lib/overview";
import { BudgetMap, type FullList } from "./BudgetMap";
import { Section } from "./ui";

/** The map of a budget under its heading. Parts that are too few or too small for a map show only `action`. */
export function BudgetMapSection({
  parts,
  fullList,
  action = null,
}: {
  /** The parts, largest budget first. */
  parts: ReadonlyArray<BudgetPart>;
  /** Where the box for the smaller parts leads. */
  fullList: FullList;
  /** A link beside the heading. */
  action?: ReactNode;
}) {
  const shape = useMapShape();
  const layout = useMemo(() => layOutMap(parts, shape), [parts, shape]);
  if (layout == null) return action;
  return (
    <Section title="The budget as a map" action={action}>
      <p className="text-sm text-muted">
        A larger box is a larger budget. The bar in a box shows how much of its
        assigned money was paid out. Click a box to go deeper.
      </p>
      <BudgetMap layout={layout} shape={shape} fullList={fullList} />
    </Section>
  );
}
