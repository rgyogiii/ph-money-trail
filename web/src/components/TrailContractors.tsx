import {
  type AwardSummary,
  type ContractorShare,
} from "@ph-money-trail/pipeline/model/records";
import { topShareOf } from "../lib/trailMap";
import { BarList, togetherNote } from "./BarList";

/** The contractors of the map that received the largest sums of the year. */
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
  return (
    <BarList
      title="Contractors with the largest sums"
      note={togetherNote(
        awards.top.length,
        topShareOf(awards),
        "the year's awards",
      )}
      rows={awards.top}
      selectedId={selectedId}
      onSelect={onSelect}
    />
  );
}
