/** What stands out about an office: its unpaid money over the years, its paid share and its largest contractors. */
import { type OverviewFile } from "@ph-money-trail/pipeline/model/files";
import {
  formatCount,
  formatPercent,
} from "@ph-money-trail/pipeline/model/format";
import {
  type AwardSummary,
  BUDGET_YEARS,
  type OfficeRecord,
  type OfficeYear,
} from "@ph-money-trail/pipeline/model/records";
import {
  TOP_CONTRACTORS,
  topFiveShare,
} from "@ph-money-trail/pipeline/model/top-contractors";
import { type ReactNode, useMemo } from "react";
import { sumOrUnknown } from "../lib/keyFigures";
import { moneyTrend } from "../lib/moneyTrend";
import { agencySpread, sizeSpread, sizeWords } from "../lib/officeCompare";
import { hrefOf } from "../lib/route";
import { addsUpOffices } from "../lib/sentences";
import { countOf } from "../lib/words";
import { AmountItem } from "./AmountList";
import { AmountBar } from "./bars";
import { CompareCard, type Comparison, SpreadChart } from "./CompareCard";
import { StandOutCard } from "./StandOutCard";
import { TrendCard } from "./TrendCard";
import { Section } from "./ui";

/** Compares the paid share of a year with the other agencies. */
function PaidShareCard({
  office,
  year,
  share,
}: {
  office: OfficeRecord;
  year: number;
  /** The paid amount as a share of the assigned amount. */
  share: number;
}) {
  function compare(file: OverviewFile): Comparison | null {
    // Only a budget agency can stand among the agencies.
    if (office.agency == null) return null;
    const result = agencySpread(file, year, office.id);
    if (result == null) return null;
    const { spread, larger } = result;
    return {
      text: `The typical agency paid out ${formatPercent(spread.typical)}. ${larger} of the ${spread.count - 1} other agencies paid out a larger share.`,
      chart: (
        <SpreadChart
          spread={spread}
          own={share}
          label={`Bar chart of ${spread.count} agencies by the share of their assigned money that they paid out`}
          axis="Share paid out"
          nouns="agencies"
        />
      ),
    };
  }
  let tooFew = "There are too few agencies to compare it with.";
  if (year < BUDGET_YEARS.first || year > BUDGET_YEARS.last) {
    tooFew = `The comparison covers ${BUDGET_YEARS.first} to ${BUDGET_YEARS.last}, so it does not hold ${year}.`;
  }
  return (
    <CompareCard
      title={`It paid out ${formatPercent(share)} of its assigned money in ${year}`}
      tooFew={tooFew}
      compare={compare}
    />
  );
}

/** The five largest contractors of a year. Each one opens its page, with a path back to this office. */
function LargestContractors({
  office,
  year,
  awards,
}: {
  office: OfficeRecord;
  year: number;
  awards: AwardSummary;
}) {
  const largest = awards.top[0]?.total ?? 0;
  const from = { id: office.id, year };
  return (
    <ul aria-label="The five largest contractors" className="-mx-3">
      {awards.top
        .slice(0, TOP_CONTRACTORS)
        .map(({ id, name, total, count }) => (
          <AmountItem
            key={id}
            name={name}
            href={hrefOf({ view: "contractor", id, from })}
            value={sumOrUnknown(total)}
            bar={<AmountBar amount={total} largest={largest} />}
            barNote={countOf(count, "award")}
          />
        ))}
    </ul>
  );
}

/** Says how many awards the share cannot place, with a space before it, or gives an empty text when each has a name. */
function unnamedNote({ unnamed, count }: AwardSummary): string {
  if (unnamed === 0) return "";
  const verb = unnamed === 1 ? "names" : "name";
  return ` ${formatCount(unnamed)} of its ${formatCount(count)} awards ${verb} no contractor, so the share can be higher.`;
}

/** Compares the part of the largest contractors with the offices of the same size. */
function ContractorsCard({
  office,
  year,
  share,
  awards,
}: {
  office: OfficeRecord;
  year: number;
  /** What the five largest contractors hold of the awards. */
  share: number;
  /** The awards of the year. */
  awards: AwardSummary;
}) {
  function compare(file: OverviewFile): Comparison | null {
    const spread = sizeSpread(file, year, awards.total);
    if (spread == null) return null;
    return {
      text: `At a typical office of its size, the five largest hold ${formatPercent(spread.typical)}. Its size: ${sizeWords(spread.from)} in awards.${unnamedNote(awards)}`,
      chart: (
        <SpreadChart
          spread={spread}
          own={share}
          label={`Bar chart of ${spread.count} offices of its size by the share that their five largest contractors hold`}
          axis="Share of the five largest"
          nouns="offices"
        />
      ),
    };
  }
  const title = `Its five largest contractors hold ${formatPercent(share)} of the value of its awards in ${year}`;
  // More offices mean more contractors, so their sum would always look better spread than one office.
  if (addsUpOffices(office)) {
    return (
      <StandOutCard
        title={title}
        text={`It adds up the awards of ${formatCount(office.memberCount)} offices, so it cannot be compared with single offices.${unnamedNote(awards)}`}
      >
        <LargestContractors office={office} year={year} awards={awards} />
      </StandOutCard>
    );
  }
  return (
    <CompareCard
      title={title}
      tooFew="There are too few offices of its size to compare it with."
      compare={compare}
    />
  );
}

/** The columns for one, two and three cards. Three cards always start with the trend, whose years need more room. */
const COLUMNS = ["", "lg:grid-cols-2", "lg:grid-cols-[3fr_2fr_2fr]"] as const;

/** Up to three cards that put the figures of an office in context. An office with too little data shows none. */
export function OfficeStandOut({
  office,
  entry,
}: {
  office: OfficeRecord;
  /** The year of the record that the page shows. */
  entry: OfficeYear;
}) {
  const { year, audit, awards } = entry;
  const trend = useMemo(() => moneyTrend(office.years), [office]);
  const topShare = topFiveShare(awards);

  const cards: Array<ReactNode> = [];
  if (trend != null) {
    cards.push(
      <TrendCard key="trend" office={office} trend={trend} shown={year} />,
    );
  }
  if (audit?.assigned != null && audit.assigned > 0 && audit.paid != null) {
    cards.push(
      <PaidShareCard
        key="paid"
        office={office}
        year={year}
        share={audit.paid / audit.assigned}
      />,
    );
  }
  if (awards != null && topShare != null) {
    cards.push(
      <ContractorsCard
        key="contractors"
        office={office}
        year={year}
        share={topShare}
        awards={awards}
      />,
    );
  }
  if (cards.length === 0) return null;
  return (
    <Section title="What stands out">
      <div className={`grid gap-4 ${COLUMNS[cards.length - 1] ?? ""}`}>
        {cards}
      </div>
    </Section>
  );
}
