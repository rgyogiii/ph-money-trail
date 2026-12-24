/** The map of an office's trail: five connected steps, then the contractors that received the largest sums. */
import { type AwardSummary } from "@ph-money-trail/pipeline/model/records";
import { type TrailStep } from "../lib/trail";
import { type Selection } from "../lib/trailMap";
import { TrailContractors } from "./TrailContractors";
import { TrailSteps } from "./TrailSteps";
import { SelectButton } from "./ui";

/** The map of the trail. Every step and contractor on it is a button that fills the details panel. */
export function OfficeTrail({
  steps,
  awards,
  selection,
  onSelect,
}: {
  steps: ReadonlyArray<TrailStep>;
  /** The awards of the year, or `null` when the record has none. */
  awards: AwardSummary | null;
  selection: Selection;
  onSelect(selection: Selection): void;
}) {
  const selectedStep = selection.kind === "step" ? selection.id : null;
  const selectedId =
    selection.kind === "contractor" ? selection.share.id : null;
  return (
    <section className="space-y-5 rounded-3xl border border-line p-4 sm:p-5">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">The trail of the money</h2>
        <p className="text-sm text-muted">
          A larger bar is a larger amount. The awards are only those posted on
          PhilGEPS. What it built has no bar, because its sum is of whole
          contracts.
        </p>
      </div>
      <TrailSteps
        steps={steps}
        wrap={(id, content) => (
          <SelectButton
            data-testid={`step-${id}`}
            selected={id === selectedStep}
            onClick={() => onSelect({ kind: "step", id })}
          >
            {content}
          </SelectButton>
        )}
      />
      {awards != null && (
        <TrailContractors
          awards={awards}
          selectedId={selectedId}
          onSelect={(share) => onSelect({ kind: "contractor", share })}
        />
      )}
    </section>
  );
}
