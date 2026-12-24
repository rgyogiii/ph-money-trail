import { isUnknown } from "@ph-money-trail/pipeline/model/evidence";
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { type OfficeRecord } from "@ph-money-trail/pipeline/model/records";
import { useMemo } from "react";
import { caseContext, openCase, retrievedOf } from "../caseActions";
import { BudgetLines } from "../components/BudgetLines";
import { BarChart, type ChartValue } from "../components/charts";
import { OfficeAbout, OfficeMembers } from "../components/OfficeAbout";
import { OfficeTrail } from "../components/OfficeTrail";
import { Picker } from "../components/Picker";
import { PatternList, ReportLink } from "../components/record";
import {
  Answer,
  Button,
  ErrorNote,
  Loading,
  Missing,
  Section,
} from "../components/ui";
import { loadOffice } from "../data/load";
import { useResource } from "../hooks";
import { caseFromOffice } from "../lib/caseBuilders";
import { hrefOf } from "../lib/route";
import { officeAnswer } from "../lib/sentences";
import { defaultYear, type TrailStep, trailOf } from "../lib/trail";

/** The labels of the chart's bars, by step. The step "What it built" has no bar: its sum is of contracts, not of a year's money. */
const BAR_LABELS: Readonly<Record<string, string>> = {
  assigned: "Assigned",
  released: "Released",
  spent: "Paid out",
  who: "Awards",
};

/** The amounts of the trail that the records state, as one bar each. */
function barsOf(steps: ReadonlyArray<TrailStep>): Array<ChartValue> {
  const bars: Array<ChartValue> = [];
  for (let i = 0, len = steps.length; i < len; i++) {
    const step = steps[i];
    if (step == null || isUnknown(step.amount)) continue;
    const label = BAR_LABELS[step.id];
    if (label != null) bars.push({ label, value: step.amount.value });
  }
  return bars;
}

/** The main action of the page and the choice of the year. */
function OfficeActions({
  office,
  year,
  meta,
}: {
  office: OfficeRecord;
  year: number;
  meta: BuildMeta;
}) {
  function open() {
    openCase(caseFromOffice(office, year, caseContext(meta)));
  }
  function choose(value: string) {
    window.location.hash = hrefOf({
      view: "office",
      id: office.id,
      year: Number(value),
    });
  }
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Button variant="primary" onClick={open}>
        Open a case
      </Button>
      <Picker
        label="Year"
        value={String(year)}
        options={office.years.map((item) => ({
          id: String(item.year),
          title: String(item.year),
        }))}
        onChange={choose}
      />
    </div>
  );
}

function OfficePage({
  office,
  year,
  meta,
}: {
  office: OfficeRecord;
  year: number;
  meta: BuildMeta;
}) {
  const retrieved = useMemo(() => retrievedOf(meta), [meta]);
  const steps = useMemo(
    () => trailOf(office, year, retrieved),
    [office, year, retrieved],
  );
  const bars = useMemo(() => barsOf(steps), [steps]);
  const entry = office.years.find((item) => item.year === year) ?? null;
  const agency = office.agency;

  return (
    <>
      <Answer
        about={office.name}
        question={`Where did this office's money go in ${year}?`}
        sentences={officeAnswer(office, year)}
      />
      <OfficeActions office={office} year={year} meta={meta} />
      <Section title="The trail of the money">
        <OfficeTrail office={office} entry={entry} steps={steps} />
      </Section>
      {bars.length >= 2 && (
        <Section title="The amounts side by side">
          <p className="text-sm text-muted">
            The bars compare the amounts of {year} that the records state. The
            awards are only those that the office posted on PhilGEPS.
          </p>
          <BarChart title={`Amounts of ${year}`} values={bars} />
        </Section>
      )}
      <PatternList flags={office.flags} total={office.flagCount} meta={meta} />
      {office.id.startsWith("a-") && agency != null && (
        <Section title="Budget lines">
          <p className="text-sm text-muted">
            The spending reports have no programme code, so the page can show
            what each line was assigned and not what it spent.
          </p>
          <BudgetLines key={year} agencyId={agency.id} year={year} />
        </Section>
      )}
      <OfficeMembers office={office} />
      <OfficeAbout office={office} entry={entry} />
      <ReportLink kind="office" id={office.id} />
    </>
  );
}

/** The page of one office: the question, the answer in two sentences, then the trail of five steps. */
export function OfficeScreen({
  id,
  year,
  meta,
}: {
  id: string;
  /** The year of the address, or `null` for the year the page picks. */
  year: number | null;
  meta: BuildMeta;
}) {
  const office = useResource(`office:${id}`, () => loadOffice(id));
  if (office.status === "loading") return <Loading />;
  if (office.status === "error") return <ErrorNote message={office.message} />;
  if (office.data == null) return <Missing what="office" />;
  const shown = year ?? defaultYear(office.data);
  // A year from the address must be one that the record lists, or the page and the year picker would disagree.
  if (shown == null || !office.data.years.some((item) => item.year === shown)) {
    return <Missing what="year of this office" />;
  }
  return (
    <OfficePage
      key={`${id}:${shown}`}
      office={office.data}
      year={shown}
      meta={meta}
    />
  );
}
