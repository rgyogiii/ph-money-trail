import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import { OFFICE_KINDS } from "@ph-money-trail/pipeline/model/records";
import { useState } from "react";
import {
  ContractorResults,
  OfficeResults,
  SearchHint,
} from "../components/SearchResults";
import {
  Answer,
  ErrorNote,
  Loading,
  RecordList,
  Section,
  TextLink,
} from "../components/ui";
import { loadOfficeSearch } from "../data/load";
import { useResource } from "../hooks";
import { hrefOf } from "../lib/route";
import { MIN_QUERY } from "../lib/search";
import { countOf } from "../lib/words";

/** How many of the largest offices the screen lists before a search. */
const LARGEST = 20;

const TEXTS = {
  office: {
    question: "Which office do you want to follow?",
    answer:
      "Type the name of a department, an agency, a state university, a city or a barangay.",
    label: "Name of an office",
  },
  contractor: {
    question: "Which contractor do you want to look up?",
    answer:
      "Type the name of a company. The page of a contractor lists every office that gave it an award.",
    label: "Name of a contractor",
  },
} as const;

/** The offices with the largest sums of awards, for a visitor who has no name in mind. */
function LargestOffices() {
  const index = useResource("office-search", loadOfficeSearch);
  if (index.status === "loading") return <Loading />;
  if (index.status === "error") return <ErrorNote message={index.message} />;
  return (
    <Section title={`The ${LARGEST} offices with the largest sums of awards`}>
      <RecordList
        empty="The data holds no office."
        rows={index.data
          .slice(0, LARGEST)
          .map(([id, name, kind, total, count]) => ({
            key: id,
            href: hrefOf({ view: "office", id, year: null }),
            name,
            note: OFFICE_KINDS[kind],
            value: `${countOf(count, "award")} worth ${formatPesos(total)}`,
          }))}
      />
    </Section>
  );
}

/** The search for one kind of record. The list follows the box as the visitor types. */
export function FindScreen({ kind }: { kind: "office" | "contractor" }) {
  const [query, setQuery] = useState("");
  const texts = TEXTS[kind];
  const searching = query.trim().length >= MIN_QUERY;
  return (
    <>
      <Answer question={texts.question} sentences={[texts.answer]} />
      <div className="space-y-2">
        <label htmlFor="find" className="sr-only">
          {texts.label}
        </label>
        <input
          id="find"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={texts.label}
          className="w-full max-w-3xl rounded-xl border border-line bg-card px-3 py-2 text-ink"
        />
        <SearchHint query={query} />
      </div>
      {searching && kind === "office" && (
        <OfficeResults key={query} query={query} />
      )}
      {searching && kind === "contractor" && (
        <ContractorResults key={query} query={query} />
      )}
      {!searching && kind === "office" && (
        <>
          <p className="text-sm">
            <TextLink href={hrefOf({ view: "no-awards" })}>
              See the agencies with a budget and no award on PhilGEPS
            </TextLink>
          </p>
          <LargestOffices />
        </>
      )}
    </>
  );
}
