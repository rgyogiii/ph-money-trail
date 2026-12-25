import { formatPercent } from "@ph-money-trail/pipeline/model/format";
import { type OfficeRecord } from "@ph-money-trail/pipeline/model/records";
import { type ReactNode, useMemo } from "react";
import { trendOption } from "../lib/chartOptions";
import { pesosOrUnknown } from "../lib/keyFigures";
import { type MoneyTrend, type MoneyYear } from "../lib/moneyTrend";
import { hrefOf } from "../lib/route";
import { Chart } from "./Chart";
import { StandOutCard } from "./StandOutCard";
import { TextLink } from "./ui";

function shareOf({ assigned, paid }: MoneyYear): string {
  if (assigned == null || paid == null || assigned <= 0) return "? Unknown";
  return formatPercent(paid / assigned);
}

/** The amounts of the chart as a table. Its years are links, so the keyboard opens the same pages as a click. */
function TrendTable({
  rows,
  hrefOfYear,
}: {
  rows: ReadonlyArray<MoneyYear>;
  /** Gives the page of a year, or `null` when the office has no record of it. */
  hrefOfYear(year: number): string | null;
}) {
  function yearCell(year: number): ReactNode {
    const href = hrefOfYear(year);
    if (href == null) return year;
    return <TextLink href={href}>{year}</TextLink>;
  }

  return (
    <table className="mt-2 w-full text-left">
      <thead className="text-muted">
        <tr>
          <th className="py-1 pr-2 font-medium">Year</th>
          <th className="py-1 pr-2 font-medium">Assigned</th>
          <th className="py-1 pr-2 font-medium">Paid out</th>
          <th className="py-1 font-medium">Share paid out</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.year} className="border-t border-line align-top">
            <td className="py-1.5 pr-2">{yearCell(row.year)}</td>
            <td className="py-1.5 pr-2">{pesosOrUnknown(row.assigned)}</td>
            <td className="py-1.5 pr-2">{pesosOrUnknown(row.paid)}</td>
            <td className="py-1.5">{shareOf(row)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The assigned and the paid money of an office over the years. A click on a year opens it. */
export function TrendCard({
  office,
  trend,
  shown,
}: {
  office: OfficeRecord;
  trend: MoneyTrend;
  /** The year that the page shows. */
  shown: number;
}) {
  const { rows, title } = trend;
  const option = useMemo(() => trendOption(trend, shown), [trend, shown]);

  function hrefOfYear(year: number): string | null {
    if (!office.years.some((entry) => entry.year === year)) return null;
    return hrefOf({ view: "office", id: office.id, year });
  }

  function open(index: number) {
    const row = rows[index];
    const href = row == null ? null : hrefOfYear(row.year);
    if (href != null) window.location.hash = href;
  }

  return (
    <StandOutCard
      title={title}
      text="The shaded gap is assigned money that was not paid out in its year."
    >
      <Chart
        label={`Line chart of the assigned and the paid money from ${rows[0]?.year} to ${rows[rows.length - 1]?.year}`}
        option={option}
        onPick={open}
      />
      <details className="text-sm">
        <summary className="cursor-pointer font-medium text-accent">
          Show the numbers
        </summary>
        <TrendTable rows={rows} hrefOfYear={hrefOfYear} />
      </details>
    </StandOutCard>
  );
}
