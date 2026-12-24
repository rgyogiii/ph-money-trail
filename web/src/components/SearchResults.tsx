import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import { OFFICE_KINDS } from "@ph-money-trail/pipeline/model/records";
import { useState } from "react";
import {
  loadContractorIndex,
  loadContractorShard,
  loadOfficeSearch,
} from "../data/load";
import { useResource } from "../hooks";
import { hrefOf } from "../lib/route";
import { findRows, MIN_QUERY, pickShard } from "../lib/search";
import { countOf } from "../lib/words";
import { Button, ErrorNote, Loading, RecordList, Section } from "./ui";

/** How many results a list shows first, and after "Show more". */
const LIMITS = { first: 8, more: 100 } as const;

function awardsNote(total: number, count: number): string {
  return `${countOf(count, "award")} worth ${formatPesos(total)}`;
}

/** The offices whose name has the words of the query, largest first. */
export function OfficeResults({ query }: { query: string }) {
  const [limit, setLimit] = useState<number>(LIMITS.first);
  const index = useResource("office-search", loadOfficeSearch);
  if (index.status === "loading") return <Loading />;
  if (index.status === "error") return <ErrorNote message={index.message} />;
  const found = findRows(index.data, query, limit);
  return (
    <Section title={`Offices (${countOf(found.total, "result")})`}>
      <RecordList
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
        <Button onClick={() => setLimit(LIMITS.more)}>Show more offices</Button>
      )}
    </Section>
  );
}

/** The contractors whose name has the words of the query, largest first. */
export function ContractorResults({ query }: { query: string }) {
  const [limit, setLimit] = useState<number>(LIMITS.first);
  const shard = useResource(`contractor-search:${query}`, async () => {
    const index = await loadContractorIndex();
    const name = pickShard(query, index.stop);
    if (name == null) return [];
    return loadContractorShard(name);
  });
  if (shard.status === "loading") return <Loading />;
  if (shard.status === "error") return <ErrorNote message={shard.message} />;
  const found = findRows(shard.data, query, limit);
  return (
    <Section title={`Contractors (${countOf(found.total, "result")})`}>
      <RecordList
        empty="No contractor has these words in its name. A very common word, such as TRADING, finds a name only together with another word."
        rows={found.rows.map(([id, name, total, count]) => ({
          key: id,
          href: hrefOf({ view: "contractor", id }),
          name,
          value: awardsNote(total, count),
        }))}
      />
      {found.total > found.rows.length && limit < LIMITS.more && (
        <Button onClick={() => setLimit(LIMITS.more)}>
          Show more contractors
        </Button>
      )}
    </Section>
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
