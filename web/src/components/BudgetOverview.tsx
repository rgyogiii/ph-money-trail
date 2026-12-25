import {
  type BuildMeta,
  type OverviewFile,
} from "@ph-money-trail/pipeline/model/files";
import { formatCount } from "@ph-money-trail/pipeline/model/format";
import { useMemo } from "react";
import {
  type KeyFigure,
  pesosOrUnknown,
  SEE_PATTERNS,
  sumOrUnknown,
} from "../lib/keyFigures";
import {
  groupParts,
  overviewYears,
  receivingCount,
  totalBudget,
} from "../lib/overview";
import { hrefOf } from "../lib/route";
import { budgetAnswer } from "../lib/sentences";
import { countOf } from "../lib/words";
import { BudgetMapSection } from "./BudgetMapSection";
import { TextLink } from "./links";
import { YearPicker } from "./Picker";
import { RecordHead } from "./RecordHead";
import { WaysToStart } from "./WaysToStart";
import { WhereToLook } from "./WhereToLook";

/** The key figures of the whole budget of a year. */
function figuresOf(
  file: OverviewFile,
  year: number,
  budget: number | null,
  /** The count of patterns in every year. */
  patterns: number,
): Array<KeyFigure> {
  const [, total = 0, count = null] =
    file.awards.find((row) => row[0] === year) ?? [];
  return [
    { label: "Budget law", value: pesosOrUnknown(budget), note: null },
    {
      label: "Awards posted on PhilGEPS",
      value: sumOrUnknown(total),
      note: count == null ? null : countOf(count, "award"),
    },
    {
      label: "Patterns to look at",
      value: formatCount(patterns),
      note: "in every year",
      link: {
        title: SEE_PATTERNS,
        href: hrefOf({ view: "flags", rule: null }),
      },
    },
  ];
}

/** The whole budget of one year at a glance: the ways to start, the key figures, where to look first, and the map. */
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
  const everyPart = hrefOf({ view: "departments", year });
  return (
    <>
      <RecordHead
        question={`Where does the national budget of ${year} go?`}
        figures={figuresOf(file, year, total, meta.counts.flags)}
        sentences={[budgetAnswer(year, total, receivingCount(parts))]}
        action={
          <YearPicker
            year={year}
            years={years}
            hrefOfYear={(next) => hrefOf({ view: "budget", year: next })}
          />
        }
        links={<WaysToStart />}
      />
      <WhereToLook key={year} parts={parts} year={year} />
      <BudgetMapSection
        parts={parts}
        fullList={{ href: everyPart }}
        action={
          <p className="text-sm">
            <TextLink href={everyPart}>
              See all departments and funds ({parts.length})
            </TextLink>
          </p>
        }
      />
    </>
  );
}
