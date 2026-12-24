import {
  type BuildMeta,
  type OverviewFile,
} from "@ph-money-trail/pipeline/model/files";
import {
  formatCount,
  formatPesos,
} from "@ph-money-trail/pipeline/model/format";
import { type ReactNode, useMemo } from "react";
import {
  groupParts,
  overviewYears,
  receivingCount,
  totalBudget,
} from "../lib/overview";
import { hrefOf } from "../lib/route";
import { budgetAnswer } from "../lib/sentences";
import { countOf } from "../lib/words";
import { BudgetParts } from "./BudgetParts";
import { YearPicker } from "./Picker";
import { Answer, TextLink } from "./ui";

/** One key figure: its label, the figure, and a line that says what it covers. */
function Figure({
  label,
  value,
  note = null,
}: {
  label: ReactNode;
  value: string;
  note?: string | null;
}) {
  return (
    <li className="card p-4">
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className="text-2xl font-semibold sm:text-3xl">{value}</p>
      {note != null && <p className="text-sm text-muted">{note}</p>}
    </li>
  );
}

function KeyFigures({
  budget,
  awards,
  patterns,
}: {
  budget: number | null;
  /** The awards of the year, or `null` when the data has none for it. */
  awards: { total: number; count: number } | null;
  /** The count of patterns in every year. */
  patterns: number;
}) {
  // A sum of 0 means that no award has an amount.
  const hasAmount = awards != null && awards.total > 0;
  return (
    <ul aria-label="Key figures" className="grid gap-4 sm:grid-cols-3">
      <Figure
        label="Budget law"
        value={budget == null ? "? Unknown" : formatPesos(budget)}
      />
      <Figure
        label="Awards posted on PhilGEPS"
        value={hasAmount ? formatPesos(awards.total) : "? Unknown"}
        note={awards == null ? null : countOf(awards.count, "award")}
      />
      <Figure
        label={
          <TextLink href={hrefOf({ view: "flags", rule: null })}>
            Patterns to look at
          </TextLink>
        }
        value={formatCount(patterns)}
        note="in every year"
      />
    </ul>
  );
}

/** The whole budget of one year at a glance: the key figures, the map, and every department and fund. */
export function BudgetOverview({
  file,
  year,
  meta,
}: {
  file: OverviewFile;
  /** A year with a budget. */
  year: number;
  meta: BuildMeta;
}) {
  const parts = useMemo(() => groupParts(file, year), [file, year]);
  const years = useMemo(() => overviewYears(file), [file]);
  const total = totalBudget(parts);
  const awards = file.awards.find((row) => row[0] === year);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <Answer
          question={`Where does the national budget of ${year} go?`}
          sentences={[budgetAnswer(year, total, receivingCount(parts))]}
        />
        <YearPicker
          year={year}
          years={years}
          hrefOfYear={(next) => hrefOf({ view: "budget", year: next })}
        />
      </div>
      <KeyFigures
        budget={total}
        awards={awards == null ? null : { total: awards[1], count: awards[2] }}
        patterns={meta.counts.flags}
      />
      <BudgetParts
        parts={parts}
        listTitle="Every department and fund"
        tagFunds
      />
    </>
  );
}
