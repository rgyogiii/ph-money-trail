import {
  formatPercent,
  formatPesos,
} from "@ph-money-trail/pipeline/model/format";
import {
  type AwardSummary,
  type ContractorShare,
} from "@ph-money-trail/pipeline/model/records";
import { barLength, topShareOf } from "../lib/trailMap";
import { countOf } from "../lib/words";
import { SelectButton } from "./ui";

/** The contractors of the map that received the largest sums of the year, each with a bar on one scale. */
export function TrailContractors({
  awards,
  selectedId,
  onSelect,
}: {
  awards: AwardSummary;
  /** The id of the contractor in the panel, or `null`. */
  selectedId: string | null;
  onSelect(share: ContractorShare): void;
}) {
  if (awards.top.length === 0) return null;
  const largest = awards.top[0]?.total ?? 0;
  const together = topShareOf(awards);
  return (
    <div className="space-y-3 border-t border-line pt-5">
      <div>
        <h3 className="font-semibold">Contractors with the largest sums</h3>
        {together != null && (
          <p className="text-sm text-muted">
            {awards.top.length === 1 ? "It holds" : "Together they hold"}{" "}
            {formatPercent(together)} of the value of the year's awards.
          </p>
        )}
      </div>
      <ul
        aria-label="Contractors with the largest sums"
        className="-mx-3 grid gap-x-3 text-sm md:grid-cols-2"
      >
        {awards.top.map((share) => (
          <li key={share.id} className="min-w-0">
            <SelectButton
              selected={share.id === selectedId}
              onClick={() => onSelect(share)}
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate font-medium">
                  {share.name}
                </span>
                <span className="shrink-0 font-semibold">
                  {formatPesos(share.total)}
                </span>
              </span>
              <span className="mt-1.5 flex items-center gap-3 text-muted">
                <span aria-hidden="true" className="h-1.5 grow">
                  <span
                    className="block h-full rounded-sm bg-accent/60"
                    style={{
                      width: barLength(largest > 0 ? share.total / largest : 0),
                    }}
                  />
                </span>
                <span className="w-20 shrink-0 text-right text-xs">
                  {countOf(share.count, "award")}
                </span>
              </span>
            </SelectButton>
          </li>
        ))}
      </ul>
    </div>
  );
}
