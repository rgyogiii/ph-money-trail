/** The first chart of the start page: which departments left the most of their assigned money unpaid. */
import {
  formatPercent,
  formatPesos,
} from "@ph-money-trail/pipeline/model/format";
import { useMemo } from "react";
import { dotOption } from "../lib/chartOptions";
import { type BudgetPart } from "../lib/overview";
import { type DepartmentComparison, whereToLook } from "../lib/whereToLook";
import { paidWords } from "../lib/words";
import { AmountItem } from "./AmountList";
import { PaidBar } from "./bars";
import { Chart } from "./Chart";
import { Section } from "./ui";

const TITLE = "Where to look first";

/** How many departments the list beside the chart names. */
const LISTED = 5;

function leftOutNote(count: number): string {
  if (count === 1) {
    return "1 department is not shown, because the audit data covers too little of its budget.";
  }
  return `${count} departments are not shown, because the audit data covers too little of their budget.`;
}

/** The dots, and what one dot means. */
function Dots({ comparison }: { comparison: DepartmentComparison }) {
  const { points, leftOut } = comparison;
  const option = useMemo(() => dotOption(comparison), [comparison]);

  function open(index: number) {
    const point = points[index];
    if (point != null) window.location.hash = point.href;
  }

  return (
    <div className="min-w-0 space-y-3">
      <p className="text-sm text-muted">
        Each dot is a department. A higher dot left more pesos unpaid, and a dot
        further left paid out a smaller share. Click a dot to open it.
      </p>
      <Chart
        label={`Dot chart of ${points.length} departments: the share of its assigned money that each one paid out, and the pesos it did not pay out`}
        option={option}
        onPick={open}
      />
      {leftOut > 0 && (
        <p className="text-sm text-muted">{leftOutNote(leftOut)}</p>
      )}
    </div>
  );
}

/** The departments with the most unpaid money, as links. */
function MostUnpaid({ comparison }: { comparison: DepartmentComparison }) {
  const title = "The most money unpaid";
  return (
    <div className="min-w-0 space-y-2">
      <h4 className="font-semibold">{title}</h4>
      <ul aria-label={title} className="-mx-3">
        {comparison.points.slice(0, LISTED).map((point) => (
          <AmountItem
            key={point.id}
            name={point.name}
            href={point.href}
            value={formatPesos(point.unpaid)}
            bar={<PaidBar share={point.share} />}
            barNote={paidWords(point.share)}
          />
        ))}
      </ul>
    </div>
  );
}

function Comparison({
  comparison,
  year,
}: {
  comparison: DepartmentComparison;
  year: number;
}) {
  const { points, typical, unpaid } = comparison;
  const first = points[0];
  if (first == null) return null;
  return (
    <div className="card space-y-5 p-4 sm:p-5">
      <div className="max-w-4xl space-y-2">
        <h3 className="text-lg font-semibold wrap-anywhere">
          {first.name} left the most money unpaid in {year}
        </h3>
        <p>
          It paid out {formatPercent(first.share)} of its assigned money. The{" "}
          {formatPesos(first.unpaid)} it did not pay out is{" "}
          {formatPercent(first.unpaid / unpaid)} of the unpaid money of the{" "}
          {points.length} departments shown.
        </p>
        <p>
          The typical department paid out {formatPercent(typical)}: half of the
          departments paid out more, and half paid out less.
        </p>
      </div>
      <div className="grid gap-x-8 gap-y-6 lg:grid-cols-[2fr_1fr]">
        <Dots comparison={comparison} />
        <MostUnpaid comparison={comparison} />
      </div>
      <p className="text-sm text-muted">
        Unpaid money is not proof of wrongdoing. It can be paid in a later year.
      </p>
    </div>
  );
}

/** Compares the departments of a year by the money that they did not pay out. */
export function WhereToLook({
  parts,
  year,
}: {
  /** The departments and funds of the year. */
  parts: ReadonlyArray<BudgetPart>;
  year: number;
}) {
  const comparison = useMemo(() => whereToLook(parts), [parts]);
  if (comparison != null) {
    return (
      <Section title={TITLE}>
        <Comparison comparison={comparison} year={year} />
      </Section>
    );
  }
  const departments = parts.filter(
    (part) => !part.isFund && (part.budget ?? 0) > 0,
  );
  const isAudited = departments.some((part) => part.spent != null);
  if (departments.length === 0 || isAudited) return null;
  return (
    <Section title={TITLE}>
      <p className="text-muted">
        No audit amounts are known for {year}, so this page cannot show what was
        paid out.
      </p>
    </Section>
  );
}
