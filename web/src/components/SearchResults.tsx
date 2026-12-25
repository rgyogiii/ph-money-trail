import {
  type ContractorSearchRow,
  type OfficeSearchRow,
} from "@ph-money-trail/pipeline/model/files";
import { OFFICE_KINDS } from "@ph-money-trail/pipeline/model/records";
import { loadOfficeSearch } from "../data/load";
import { useContractorRows, useResource, useShowMore } from "../hooks";
import { hrefOf } from "../lib/route";
import { findOffices, findRows, MIN_QUERY } from "../lib/search";
import { awardsNote, countOf } from "../lib/words";
import { Button, ErrorNote, Loading, RecordList, Section } from "./ui";

/** How many results a list shows first, and after "Show more". */
const LIMITS = { first: 8, more: 100 } as const;

function OfficeRows({
  query,
  offices,
}: {
  query: string;
  offices: Array<OfficeSearchRow>;
}) {
  const { limit, list, showMore } = useShowMore<HTMLUListElement>(LIMITS.first);
  const found = findOffices(offices, query, limit);
  return (
    <Section title={`Offices (${countOf(found.total, "result")})`}>
      <RecordList
        ref={list}
        empty="No office has these words in its name."
        rows={found.rows.map(([id, name, kind, total, count]) => ({
          key: id,
          href: hrefOf({ view: "office", id, year: null }),
          name,
          note: OFFICE_KINDS[kind],
          value: count > 0 ? awardsNote(total, count) : null,
        }))}
      />
      {found.total > found.rows.length && limit < LIMITS.more && (
        <Button onClick={() => showMore(LIMITS.more)}>Show more offices</Button>
      )}
    </Section>
  );
}

/** The offices whose name has the words of the query, largest first. */
export function OfficeResults({ query }: { query: string }) {
  const index = useResource("office-search", loadOfficeSearch);
  if (index.status === "loading") return <Loading />;
  if (index.status === "error") return <ErrorNote message={index.message} />;
  // The key gives each query a new list with its first rows, and the loaded names stay.
  return <OfficeRows key={query} query={query} offices={index.data} />;
}

function ContractorRows({
  query,
  contractors,
  isPartial,
}: {
  query: string;
  contractors: Array<ContractorSearchRow>;
  /** Whether the rows are only a part of the matches. */
  isPartial: boolean;
}) {
  const { limit, list, showMore } = useShowMore<HTMLUListElement>(LIMITS.first);
  const found = findRows(contractors, query, limit);
  // The count of a part would read as the count of all matches.
  let title = "Contractors";
  if (!isPartial) title += ` (${countOf(found.total, "result")})`;
  return (
    <Section title={title}>
      {isPartial && (
        <p className="text-sm text-muted">
          These words are too common to search alone, so this list is not
          complete. Add another word of the name.
        </p>
      )}
      <RecordList
        ref={list}
        empty="No contractor has these words in its name. A very common word, such as TRADING, finds a name only together with another word."
        rows={found.rows.map(([id, name, total, count]) => ({
          key: id,
          href: hrefOf({ view: "contractor", id }),
          name,
          value: awardsNote(total, count),
        }))}
      />
      {found.total > found.rows.length && limit < LIMITS.more && (
        <Button onClick={() => showMore(LIMITS.more)}>
          Show more contractors
        </Button>
      )}
    </Section>
  );
}

/** The contractors whose name has the words of the query, largest first. */
export function ContractorResults({ query }: { query: string }) {
  const { rows, isPartial } = useContractorRows(query);
  if (rows.status === "loading") return <Loading />;
  if (rows.status === "error") return <ErrorNote message={rows.message} />;
  return (
    <ContractorRows
      key={query}
      query={query}
      contractors={rows.data}
      isPartial={isPartial}
    />
  );
}

/** The words under a search box before the query is long enough. */
export function SearchHint({ query }: { query: string }) {
  if (query.trim().length >= MIN_QUERY) return null;
  return (
    <p className="text-sm text-muted">
      Type {MIN_QUERY} letters or more of a name.
    </p>
  );
}
