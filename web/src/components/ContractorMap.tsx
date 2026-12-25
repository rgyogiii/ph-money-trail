/** The map of a contractor's record: what it received, its years, and the offices that gave it the most. */
import { isUnknown } from "@ph-money-trail/pipeline/model/evidence";
import {
  formatCount,
  formatPesos,
} from "@ph-money-trail/pipeline/model/format";
import { type ContractorRecord } from "@ph-money-trail/pipeline/model/records";
import {
  CONTRACTOR_STEPS,
  type ContractorPart,
  type ContractorSelection,
  MAP_OFFICES,
  partOf,
} from "../lib/contractorMap";
import { topShareOf } from "../lib/trailMap";
import { countOf } from "../lib/words";
import { BarList, togetherNote } from "./BarList";
import { YearColumns } from "./charts";
import { SelectButton } from "./ui";

function amountText(
  { jointProjects }: ContractorRecord,
  { amount }: ContractorPart,
): string {
  if (amount == null) {
    return jointProjects == null ? "None listed" : "With partners only";
  }
  if (isUnknown(amount)) return "? Unknown";
  return formatPesos(amount.value);
}

/** Counts the DPWH projects: those under the contractor's name alone, then those with partners. */
function projectCount({
  projects,
  jointProjects,
}: ContractorRecord): string | null {
  if (projects == null) {
    if (jointProjects == null) return null;
    return countOf(jointProjects.count, "project");
  }
  const own = countOf(projects.count, "project");
  if (jointProjects == null) return own;
  return `${own}, ${formatCount(jointProjects.count)} more with partners`;
}

/** The count behind the amount of a step, or `null` for the owners. */
function countText(
  contractor: ContractorRecord,
  part: ContractorPart,
): string | null {
  if (part.key === "awards") return countOf(contractor.count, "award");
  return part.key === "projects" ? projectCount(contractor) : null;
}

/** The three steps that every contractor has: its awards, its DPWH projects and its owners. */
function Steps({
  contractor,
  selection,
  retrieved,
  onSelect,
}: {
  contractor: ContractorRecord;
  selection: ContractorSelection;
  retrieved: Readonly<Record<string, string>>;
  onSelect(selection: ContractorSelection): void;
}) {
  return (
    <ul className="-mx-3 grid gap-1 sm:grid-cols-3">
      {CONTRACTOR_STEPS.map((id) => {
        const part = partOf(contractor, { kind: "step", id }, retrieved);
        if (part == null) return null;
        const count = countText(contractor, part);
        return (
          <li key={id} className="min-w-0">
            <SelectButton
              data-testid={`part-${id}`}
              selected={selection.kind === "step" && selection.id === id}
              onClick={() => onSelect({ kind: "step", id })}
            >
              <span className="flex items-baseline justify-between gap-x-3 sm:block">
                <span className="block text-sm font-medium text-muted">
                  {part.title}
                </span>
                <span className="block font-semibold sm:text-lg">
                  {amountText(contractor, part)}
                </span>
              </span>
              {count != null && (
                <span className="block text-sm text-muted max-sm:text-right">
                  {count}
                </span>
              )}
            </SelectButton>
          </li>
        );
      })}
    </ul>
  );
}

/** The map of the record. Every step, year and office on it is a button that fills the details panel. */
export function ContractorMap({
  contractor,
  selection,
  retrieved,
  onSelect,
}: {
  contractor: ContractorRecord;
  selection: ContractorSelection;
  /** The day the build downloaded each source. */
  retrieved: Readonly<Record<string, string>>;
  onSelect(selection: ContractorSelection): void;
}) {
  const { years, total } = contractor;
  const offices = contractor.offices.slice(0, MAP_OFFICES);
  return (
    <section className="card space-y-5 p-4 sm:p-5">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Where its money came from</h2>
        <p className="text-sm text-muted">
          The awards are only those posted on PhilGEPS.
          {(contractor.projects != null || contractor.jointProjects != null) &&
            " DPWH keeps its own list of projects, and a project can also be an award. Do not add the two amounts."}
        </p>
      </div>
      <Steps
        contractor={contractor}
        selection={selection}
        retrieved={retrieved}
        onSelect={onSelect}
      />
      {years.length >= 2 && (
        <YearColumns
          title="Its awards by year"
          years={years}
          selectedYear={selection.kind === "year" ? selection.year : null}
          onSelect={(year) => onSelect({ kind: "year", year })}
        />
      )}
      <BarList
        title="Offices that gave it the most"
        note={togetherNote(
          offices.length,
          topShareOf({ top: offices, total }),
          "all its awards",
        )}
        rows={offices}
        selectedId={selection.kind === "office" ? selection.id : null}
        onSelect={({ id }) => onSelect({ kind: "office", id })}
      />
    </section>
  );
}
