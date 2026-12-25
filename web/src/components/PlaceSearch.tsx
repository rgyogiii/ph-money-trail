import { searchWords } from "@ph-money-trail/pipeline/model/search";
import { useMemo, useState } from "react";
import { useShowMore } from "../hooks";
import { type AmountRow } from "../lib/amountRows";
import { pesosOrUnknown } from "../lib/keyFigures";
import { findPlaces } from "../lib/places";
import { countOf } from "../lib/words";
import { FilterField } from "./FilterField";
import { Button, RecordList } from "./ui";

/** How many matches the search suggests before a click shows the rest. */
const SUGGESTED = 3;

/** Counts the matches for the line above them: "3 of 18 places". */
function statusOf(total: number, shown: number): string {
  if (total === 0) return "No place or region has these words in its name.";
  if (total > shown) return `${shown} of ${countOf(total, "place")}`;
  return countOf(total, "place");
}

function matchRow({ id, href, name, note, count, amount }: AmountRow) {
  return {
    key: id,
    href,
    name,
    note: `${note} · ${countOf(count ?? 0, "office")}`,
    value: pesosOrUnknown(amount),
  };
}

/** The search for a place or a region. It suggests the closest places while the visitor types. */
export function PlaceSearch({
  rows,
}: {
  /** Every place, in any order. */
  rows: ReadonlyArray<AmountRow>;
}) {
  const [text, setText] = useState("");
  const { limit, list, showMore, reset } =
    useShowMore<HTMLUListElement>(SUGGESTED);
  const matches = useMemo(() => findPlaces(rows, text), [rows, text]);
  // Spaces and punctuation hold no word to search for.
  const isSearching = searchWords(text).length > 0;

  function type(next: string) {
    setText(next);
    reset();
  }

  return (
    // The field is never wider than this, so the suggestions end at the same line.
    <div className="max-w-xl space-y-3">
      <FilterField
        label="Name of a place or a region"
        value={text}
        onChange={type}
      />
      {/* The line stays on the page when it is empty, because a screen reader reads only the changes of a known line. */}
      <p role="status" className="text-sm text-muted">
        {isSearching && statusOf(matches.length, limit)}
      </p>
      {matches.length > 0 && (
        <RecordList
          ref={list}
          label="Matching places"
          rows={matches.slice(0, limit).map(matchRow)}
          empty=""
        />
      )}
      {matches.length > limit && (
        <Button onClick={() => showMore(matches.length)}>
          Show all {countOf(matches.length, "match", "matches")}
        </Button>
      )}
    </div>
  );
}
