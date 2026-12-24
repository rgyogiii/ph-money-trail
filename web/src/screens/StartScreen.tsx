import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { type OfficeRecord } from "@ph-money-trail/pipeline/model/records";
import { useMemo } from "react";
import { retrievedOf } from "../caseActions";
import { SearchBox } from "../components/SearchBox";
import { ContractorResults, OfficeResults } from "../components/SearchResults";
import { TrailSteps } from "../components/TrailSteps";
import {
  Answer,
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
import { trailOf } from "../lib/trail";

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

/** One office and year: the two sentences of its page, then its five steps as a small map. */
function ExampleTrail({
  office,
  year,
  meta,
}: {
  office: OfficeRecord;
  year: number;
  meta: BuildMeta;
}) {
  const steps = useMemo(
    () => trailOf(office, year, retrievedOf(meta)),
    [office, year, meta],
  );
  return (
    <Section title="One real example">
      <div className="space-y-5 rounded-3xl border border-line p-4 sm:p-5">
        <p data-testid="example" className="max-w-3xl">
          {officeAnswer(office, year).join(" ")}
        </p>
        <TrailSteps
          steps={steps}
          label="The five steps of the example"
          wrap={(_, content) => (
            <div className="border border-transparent p-3">{content}</div>
          )}
        />
        <ButtonLink href={hrefOf({ view: "office", id: office.id, year })}>
          Follow this money
        </ButtonLink>
      </div>
    </Section>
  );
}

/** The real example that the build picked. A build without one shows nothing here. */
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
  return <ExampleTrail office={office.data} year={example.year} meta={meta} />;
}

/** The four kinds of record that a visitor can start from. */
function WaysIn() {
  return (
    <Section title="Four ways in">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
  );
}

/** The start screen: a large search box, four ways in and one real example. It shows no dashboard. */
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
      <div className="max-w-3xl space-y-6">
        <Answer
          question="Where did the money of a government office go?"
          sentences={[
            "Search an office or a contractor to follow public money in five steps: assigned, released, spent, who got it and what it built.",
          ]}
        />
        {/* The key empties the box when the address has another query. */}
        <SearchBox key={query} query={query} large />
      </div>
      {searching ? (
        <div className="max-w-3xl space-y-8">
          <OfficeResults key={`o:${query}`} query={query} />
          <ContractorResults key={`c:${query}`} query={query} />
        </div>
      ) : (
        <>
          <WaysIn />
          <Example meta={meta} />
        </>
      )}
    </>
  );
}
