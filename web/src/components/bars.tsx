/** The bars of the lists and of the budget map. A figure always stands beside a bar, so a screen reader skips it. */
import { barLength } from "../lib/trailMap";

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

/** An amount as a bar on the scale of the largest one. An amount that is unknown or 0 has no bar. */
export function AmountBar({
  amount,
  largest,
}: {
  amount: number | null;
  /** The amount that fills the whole width. */
  largest: number;
}) {
  return (
    <span aria-hidden="true" className="block h-1.5">
      {amount != null && amount > 0 && (
        <span
          className="block h-full rounded-sm bg-accent/60"
          style={{ width: barLength(amount / largest) }}
        />
      )}
    </span>
  );
}
