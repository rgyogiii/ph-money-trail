import { formatCount, formatPercent, formatPesos } from "../model/format";
import { type FlagRecord, type FlagRuleId } from "../model/records";

/** What a screen shows about one flag rule. */
export interface FlagRuleInfo {
  /** The rule's id. */
  id: FlagRuleId;
  /** The rule's name in a few words. */
  title: string;
  /** How the rule works, with its limits. */
  definition: string;
  /** The ordinary reasons for the pattern, shown under "Why this may be normal". */
  innocent: ReadonlyArray<string>;
  /** Whether the build runs the rule. */
  enabled: boolean;
  /** Why the build does not run the rule. */
  disabledReason: string | null;
}

/** The eight flag rules. Each rule finds a pattern in the records and states no conclusion about it. */
export const FLAG_RULES: Readonly<Record<FlagRuleId, FlagRuleInfo>> = {
  "low-spending": {
    id: "low-spending",
    title: "Low spending, year after year",
    definition:
      "The office paid out less than 60% of the money released to it in each of 3 or more years in a row. The amounts come from the annual financial report of the Commission on Audit. A year with no released amount or no paid amount ends the count.",
    innocent: [
      "A large project can take several years, so the money is paid in a later year.",
      "A release late in the year leaves little time to pay it out before the year ends.",
      "Some funds stay valid for more than one year, and the report counts the payments in the year they are made.",
    ],
    enabled: true,
    disabledReason: null,
  },
  "year-end-rush": {
    id: "year-end-rush",
    title: "Most commitments in the last quarter",
    definition:
      "The office made 50% or more of its commitments of a year in the last quarter of that year. The rule needs the committed amount of each of the four quarters.",
    innocent: [
      "A release late in the year moves the commitments to the last quarter.",
      "Bidding takes months, so contracts planned early in the year are often signed late in it.",
    ],
    enabled: false,
    disabledReason:
      "This rule needs the amounts by quarter. Only COMPASS has them, and COMPASS states no terms of use, so the build reads no data from it.",
  },
  "contractor-share": {
    id: "contractor-share",
    title: "One contractor with half of an office's awards",
    definition:
      "One contractor received 50% or more of the value of the awards that an office posted on PhilGEPS in one year. The rule looks only at a year with 10 or more awards that add up to ₱5 million or more. It counts the awards with a known amount and a known date, also those with a withheld or missing contractor name.",
    innocent: [
      "One large contract, such as a building, can be most of a small office's awards in a year.",
      "Some goods and services have few suppliers in a province.",
      "PhilGEPS does not hold every award of an office, so the true share can be lower.",
    ],
    enabled: true,
    disabledReason: null,
  },
  "split-awards": {
    id: "split-awards",
    title: "Several awards just under ₱1 million",
    definition:
      "An office gave one contractor 3 or more awards within 30 days, each from ₱900,000 to ₱1,000,000, by a mode other than public bidding. National and international competitive bidding count as public bidding. ₱1 million is a common limit for small value procurement, and the limit differs by kind of office and by year.",
    innocent: [
      "An office can buy the same goods for several units or schools, each with its own budget.",
      "The limit for small value procurement differs by kind of office and has changed over the years, so ₱1 million may not be the limit that applied.",
      "Separate needs can arise in the same month.",
    ],
    enabled: true,
    disabledReason: null,
  },
  "short-notice": {
    id: "short-notice",
    title: "Public bidding with a short notice",
    definition:
      "An office gave 5 or more public bidding awards in one year after a notice of fewer than 7 days, and they are 20% or more of its public bidding awards of that year. The notice time is the count of days from the day PhilGEPS published the notice to its closing date.",
    innocent: [
      "A notice that an office posts again after a failed bidding can have a shorter time.",
      "The published date in the data can be the date of a later change to the notice.",
      "The rules allow a shorter time for some kinds of procurement.",
    ],
    enabled: true,
    disabledReason: null,
  },
  "amount-at-budget": {
    id: "amount-at-budget",
    title: "Contract amount above or equal to the approved budget",
    definition:
      "The rule has two parts. Part one: an award has a contract amount above its approved budget. Part two: 5 or more public bidding awards from one office to one contractor in one year equal the approved budget to the peso, and they are 80% or more of that contractor's public bidding awards from the office in that year.",
    innocent: [
      "An office can type the approved budget of one lot and the contract amount of the whole award, or the other way round.",
      "A fixed price, such as a regulated price or a price list, gives the same amount as the budget.",
      "A typing error in one of the two amounts gives the same pattern.",
    ],
    enabled: true,
    disabledReason: null,
  },
  "complete-not-finished": {
    id: "complete-not-finished",
    title: "Marked completed with progress below 100%",
    definition:
      "DPWH marks a project as completed, and the progress that DPWH states for the same project is below 100%.",
    innocent: [
      "The status and the progress can be updated on different days.",
      "A project can be accepted as complete while small corrections are still open.",
    ],
    enabled: true,
    disabledReason: null,
  },
  "many-projects": {
    id: "many-projects",
    title: "Many projects at the same time",
    definition:
      "A contractor had 50 or more DPWH projects running on the same day. A project runs from its start date to its completion date, or to the date its contract expires when no completion date is stated. About 1 contractor in 100 reaches this count.",
    innocent: [
      "A large contractor has the staff and the equipment for many projects at once.",
      "A completion date that DPWH has not updated makes a finished project look as if it still runs.",
      "Many small projects, such as school buildings of one programme, can run at the same time.",
    ],
    enabled: true,
    disabledReason: null,
  },
};

/** Reads one of a flag's values as a number. */
function numberOf(flag: FlagRecord, key: string): number {
  return Number(flag.values[key]);
}

/**
 * Writes the one sentence that states a flag, from a fixed template of its rule.
 * No sentence comes from a model, so each one can be checked against the flag's values.
 */
export function describeFlag(flag: FlagRecord): string {
  const office = flag.officeName;
  const contractor = flag.contractorName;
  const year = flag.year;
  switch (flag.rule) {
    case "low-spending":
      return `${office} paid out less than 60% of the money released to it in each of ${flag.values.years} years in a row, ${flag.values.firstYear} to ${flag.values.lastYear}.`;
    case "year-end-rush":
      return `${office} made ${formatPercent(numberOf(flag, "share"))} of its ${year} commitments in the last quarter of the year.`;
    case "contractor-share":
      return `${contractor} received ${formatPercent(numberOf(flag, "share"))} of the value of the awards that ${office} posted in ${year}: ${formatPesos(numberOf(flag, "contractorTotal"))} of ${formatPesos(numberOf(flag, "officeTotal"))}.`;
    case "split-awards":
      return `${office} gave ${contractor} ${formatCount(numberOf(flag, "count"))} awards within ${formatCount(numberOf(flag, "days"))} days, each from ₱900,000 to ₱1 million, for ${formatPesos(numberOf(flag, "total"))} in all.`;
    case "short-notice":
      return `${office} gave ${formatCount(numberOf(flag, "count"))} of its ${formatCount(numberOf(flag, "of"))} public bidding awards in ${year} after a notice of fewer than 7 days.`;
    case "amount-at-budget": {
      const count = numberOf(flag, "count");
      if (flag.values.kind === "equal") {
        return `${formatCount(count)} of the ${formatCount(numberOf(flag, "of"))} public bidding awards from ${office} to ${contractor} in ${year} equal the approved budget to the peso.`;
      }
      let awards = `${formatCount(count)} awards`;
      if (count === 1) awards = "1 award";
      return `${office} posted ${awards} in ${year} with a contract amount above the approved budget.`;
    }
    case "complete-not-finished":
      return `DPWH marks the project ${flag.values.project} as completed, and its progress is ${flag.values.progress}%.`;
    case "many-projects":
      return `${contractor} had ${formatCount(numberOf(flag, "count"))} DPWH projects running on the same day, ${flag.values.date}.`;
  }
}
