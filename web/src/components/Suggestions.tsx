import {
  type ContractorSearchRow,
  type OfficeSearchRow,
} from "@ph-money-trail/pipeline/model/files";
import { OFFICE_KINDS } from "@ph-money-trail/pipeline/model/records";
import { loadOfficeSearch } from "../data/load";
import { type Resource, useContractorRows, useResource } from "../hooks";
import { hrefOf, parseRoute } from "../lib/route";
import { findOffices, findRows } from "../lib/search";
import { awardsNote, countOf } from "../lib/words";
import { TextLink } from "./links";
import { ErrorNote } from "./ui";

/** How many offices, and how many contractors, the list suggests. */
const SHOWN = 5;

/** One suggested record. */
interface Suggestion {
  id: string;
  name: string;
  href: string;
  /** The line under the name. */
  note: string;
}

function officeOf([id, name, kind, total, count]: OfficeSearchRow): Suggestion {
  let note: string = OFFICE_KINDS[kind];
  if (count > 0) note += `, ${awardsNote(total, count)}`;
  return { id, name, href: hrefOf({ view: "office", id, year: null }), note };
}

function contractorOf([
  id,
  name,
  total,
  count,
]: ContractorSearchRow): Suggestion {
  const href = hrefOf({ view: "contractor", id });
  return { id, name, href, note: awardsNote(total, count) };
}

/**
 * Counts what the search found, without a kind that has no match: "7 offices and 1 contractor".
 * If the search holds only a part of the contractors, the text gives no count of them.
 */
function foundText(
  offices: number,
  contractors: number,
  isPartial: boolean,
): string {
  const parts: Array<string> = [];
  if (offices > 0) parts.push(countOf(offices, "office"));
  if (contractors > 0) {
    parts.push(
      isPartial ? "some contractors" : countOf(contractors, "contractor"),
    );
  }
  return parts.join(" and ");
}

/** The message of the first list that did not load, or `null`. */
function errorOf(
  offices: Resource<unknown>,
  contractors: Resource<unknown>,
): string | null {
  if (offices.status === "error") return offices.message;
  if (contractors.status === "error") return contractors.message;
  return null;
}

/** What a screen reader hears about the search. An error has its own alert, so the text is empty then. */
function statusOf(
  loading: boolean,
  found: string,
  error: string | null,
): string {
  if (loading) return "Loading the records…";
  if (found !== "") {
    const start = found.charAt(0).toUpperCase() + found.slice(1);
    return `${start} found. Press the down arrow to go to the suggestions.`;
  }
  if (error != null) return "";
  return "No office or contractor has these words in its name.";
}

/** A new page closes the suggestions. A link to the page that already shows opens no new page, so it closes them here. */
function closeOnSamePage(href: string, onStay: () => void) {
  // Two addresses can name one page, for example with and without a slash at the end.
  if (hrefOf(parseRoute(window.location.hash)) === href) onStay();
}

/** The suggestions of one kind. The whole row is the click area of its link, whose name is the record's name. */
function Group({
  title,
  label,
  rows,
  onStay,
}: {
  title: string;
  /** The name of the list for a screen reader. */
  label: string;
  rows: ReadonlyArray<Suggestion>;
  onStay(): void;
}) {
  if (rows.length === 0) return null;
  return (
    <div>
      <p className="px-3 py-1 text-xs font-medium text-muted">{title}</p>
      <ul aria-label={label}>
        {rows.map((row) => (
          <li
            key={row.id}
            className="relative rounded-xl px-3 py-2 text-sm wrap-anywhere focus-within:bg-panel hover:bg-panel"
          >
            <a
              href={row.href}
              onClick={() => closeOnSamePage(row.href, onStay)}
              // The link covers the row, so its focus ring goes around the row and not around the name.
              className="block font-medium outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-ink"
            >
              {row.name}
            </a>
            <span className="block text-muted">{row.note}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The link to every result of the typed words. */
function AllResults({
  query,
  found,
  onStay,
}: {
  query: string;
  /** What the search found, in words. */
  found: string;
  onStay(): void;
}) {
  const href = hrefOf({ view: "start", query: query.trim() });
  return (
    <p className="border-t border-line px-3 pt-3 pb-1 text-sm">
      <TextLink href={href} onClick={() => closeOnSamePage(href, onStay)}>
        See all {found}
      </TextLink>
    </p>
  );
}

/** Loads what a query can match, and finds the rows that the list suggests with the words about them. */
function useSuggestions(query: string) {
  const offices = useResource("office-search", loadOfficeSearch);
  const { rows: contractors, isPartial } = useContractorRows(query);
  const foundOffices = findOffices(
    offices.status === "ready" ? offices.data : [],
    query,
    SHOWN,
  );
  const foundContractors = findRows(
    contractors.status === "ready" ? contractors.data : [],
    query,
    SHOWN,
  );
  const isIncomplete = isPartial && foundContractors.total > 0;
  return {
    offices: foundOffices.rows.map(officeOf),
    contractors: foundContractors.rows.map(contractorOf),
    loading: offices.status === "loading" || contractors.status === "loading",
    error: errorOf(offices, contractors),
    found: foundText(foundOffices.total, foundContractors.total, isIncomplete),
    isIncomplete,
    hasMore: foundOffices.total > SHOWN || foundContractors.total > SHOWN,
  };
}

/** The offices and contractors that a typed query matches, largest first, with a link to all results. */
export function Suggestions({
  query,
  onStay,
}: {
  /** The typed words, long enough to search. */
  query: string;
  /** Called when the visitor follows a link to the page that already shows. */
  onStay(): void;
}) {
  const { offices, contractors, loading, error, found, isIncomplete, hasMore } =
    useSuggestions(query);

  return (
    <div className="card space-y-2 p-2 shadow-xl">
      {/* The lists show together: a list that comes later would move the rows under the pointer. */}
      {!loading && (
        <div className="grid gap-2 lg:auto-cols-fr lg:grid-flow-col">
          <Group
            title="Offices"
            label="Suggested offices"
            rows={offices}
            onStay={onStay}
          />
          <Group
            title="Contractors"
            label="Suggested contractors"
            rows={contractors}
            onStay={onStay}
          />
        </div>
      )}
      {/* The lists show what was found, so only a screen reader needs the count. */}
      <p
        role="status"
        className={
          !loading && found !== "" ? "sr-only" : "px-3 py-1 text-sm text-muted"
        }
      >
        {statusOf(loading, found, error)}
      </p>
      {error != null && <ErrorNote message={error} />}
      {!loading && isIncomplete && (
        <p className="px-3 py-1 text-sm text-muted">
          Add another word to find more contractors.
        </p>
      )}
      {!loading && hasMore && (
        <AllResults
          query={query}
          found={isIncomplete ? "results" : found}
          onStay={onStay}
        />
      )}
    </div>
  );
}
