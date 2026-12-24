import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { type FormEvent, useState } from "react";
import { ContractorResults, OfficeResults } from "../components/SearchResults";
import {
  Answer,
  Button,
  ButtonLink,
  ErrorNote,
  Loading,
  Section,
} from "../components/ui";
import { loadOffice } from "../data/load";
import { useResource } from "../hooks";
import { hrefOf } from "../lib/route";
import { MIN_QUERY } from "../lib/search";
import { officeAnswer } from "../lib/sentences";

const WAYS_IN = [
  {
    title: "Start with an office",
    text: "A department, an agency, a state university, a city or a barangay.",
    href: hrefOf({ view: "find", kind: "office" }),
  },
  {
    title: "Start with a place",
    text: "The offices of one province that posted awards.",
    href: hrefOf({ view: "places" }),
  },
  {
    title: "Start with a contractor",
    text: "A company, with every office that gave it an award.",
    href: hrefOf({ view: "find", kind: "contractor" }),
  },
  {
    title: "Start with a project",
    text: "A road, a bridge or a building of the public works department.",
    href: hrefOf({ view: "projects" }),
  },
] as const;

/** The search box. Its button is the one main action of the start screen. */
function SearchBox({ query }: { query: string }) {
  const [text, setText] = useState(query);
  function submit(event: FormEvent) {
    event.preventDefault();
    window.location.hash = hrefOf({ view: "start", query: text.trim() });
  }
  return (
    <search>
      <form onSubmit={submit} className="flex flex-wrap gap-2">
        <label htmlFor="search" className="sr-only">
          Name of an office or a contractor
        </label>
        <input
          id="search"
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Name of an office or a contractor"
          className="min-w-0 grow rounded-xl border border-line bg-surface px-3 py-2 text-ink"
        />
        <Button type="submit" variant="primary">
          Search
        </Button>
      </form>
    </search>
  );
}

/** One real office and year, answered in the two sentences of its page. */
function Example({ meta }: { meta: BuildMeta }) {
  const example = meta.example;
  const office = useResource(`example:${example?.officeId}`, async () => {
    if (example == null) return null;
    return loadOffice(example.officeId);
  });
  if (example == null) return null;
  if (office.status === "loading") return <Loading />;
  if (office.status === "error") return <ErrorNote message={office.message} />;
  if (office.data == null) return null;
  return (
    <Section title="One real example">
      <div className="space-y-2 rounded-2xl border border-line bg-surface p-4">
        <p data-testid="example">
          {officeAnswer(office.data, example.year).join(" ")}
        </p>
        <ButtonLink
          href={hrefOf({
            view: "office",
            id: example.officeId,
            year: example.year,
          })}
        >
          Follow this money
        </ButtonLink>
      </div>
    </Section>
  );
}

/** The start screen: a search box, four ways in and one real example. It shows no dashboard. */
export function StartScreen({
  meta,
  query,
}: {
  /** The facts about the build. */
  meta: BuildMeta;
  /** The query of the address, or `""`. */
  query: string;
}) {
  const searching = query.trim().length >= MIN_QUERY;
  return (
    <>
      <Answer
        question="Where did the money of a government office go?"
        sentences={[
          "Search an office or a contractor to follow public money in five steps: assigned, released, spent, who got it and what it built.",
        ]}
      />
      {/* The key empties the box when the address has another query. */}
      <SearchBox key={query} query={query} />
      {searching ? (
        <>
          <OfficeResults key={`o:${query}`} query={query} />
          <ContractorResults key={`c:${query}`} query={query} />
        </>
      ) : (
        <>
          <Section title="Four ways in">
            <ul className="grid gap-3 sm:grid-cols-2">
              {WAYS_IN.map((way) => (
                <li key={way.href}>
                  <a
                    href={way.href}
                    className="block h-full space-y-1 rounded-2xl border border-line p-4 hover:bg-panel"
                  >
                    <span className="block font-semibold text-accent underline">
                      {way.title}
                    </span>
                    <span className="block text-sm text-muted">{way.text}</span>
                  </a>
                </li>
              ))}
            </ul>
          </Section>
          <Example meta={meta} />
        </>
      )}
    </>
  );
}
