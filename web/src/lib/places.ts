import { type PlaceRecord } from "@ph-money-trail/pipeline/model/files";
import {
  matchesQuery,
  searchWords,
} from "@ph-money-trail/pipeline/model/search";
import { type AmountRow, knownSum, sortRows } from "./amountRows";
import { hrefOf } from "./route";

/** Turns a place into a row of a list. The region is the note, because two regions can hold places of one name. */
export function placeRow(place: PlaceRecord): AmountRow {
  const { id, region, province, offices, total } = place;
  return {
    id,
    name: province,
    href: hrefOf({ view: "place", id }),
    note: region,
    amount: knownSum(total),
    count: offices,
    region,
    year: null,
  };
}

/** The sums over every place. The build adds 0 for a missing amount, so a sum of 0 is unknown. */
export function placeTotals(places: ReadonlyArray<PlaceRecord>): {
  awards: number | null;
  offices: number;
} {
  let awards = 0;
  let offices = 0;
  for (const place of places) {
    awards += place.total;
    offices += place.offices;
  }
  return { awards: knownSum(awards), offices };
}

/**
 * Finds the places whose name or region has a word that starts with each typed word. The places with every typed word
 * as a whole word come first, so "region vi" lists Region VI before Region VII. Each group has the largest amount first.
 */
export function findPlaces(
  rows: ReadonlyArray<AmountRow>,
  text: string,
): Array<AmountRow> {
  const query = searchWords(text);
  const whole: Array<AmountRow> = [];
  const started: Array<AmountRow> = [];
  for (const row of rows) {
    const words = searchWords(`${row.name} ${row.region ?? ""}`);
    if (!matchesQuery(words, query)) continue;
    const isWhole = query.every((word) => words.includes(word));
    (isWhole ? whole : started).push(row);
  }
  return [...sortRows(whole, "amount"), ...sortRows(started, "amount")];
}
