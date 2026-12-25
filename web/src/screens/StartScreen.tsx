import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { type OfficeRecord } from "@ph-money-trail/pipeline/model/records";
import { useMemo } from "react";
import { retrievedOf } from "../caseActions";
import { BudgetOverview } from "../components/BudgetOverview";
import { Missing } from "../components/Missing";
import {
  ContractorResults,
  OfficeResults,
  SearchHint,
} from "../components/SearchResults";
import { TrailSteps } from "../components/TrailSteps";
import {
  Answer,
  ButtonLink,
  ErrorNote,
  Loading,
  Section,
} from "../components/ui";
import { loadOffice, loadOverview } from "../data/load";
import { useResource } from "../hooks";
import { overviewYears, startYear } from "../lib/overview";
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
      <div className="card space-y-5 p-4 sm:p-5">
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
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {WAYS_IN.map((way) => (
          <li key={way.href}>
            <a
              href={way.href}
              className="card block h-full space-y-1 p-4 hover:bg-panel"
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

/** The top of the start screen while it has no budget to show. */
function SearchAnswer() {
  return (
    <Answer
      question="Where did the money of a government office go?"
      sentences={[
        "Search an office or a contractor to follow public money in five steps: assigned, released, spent, who got it and what it built.",
      ]}
    />
  );
}

/** The budget of a year, then the four ways in and the example, which show also when the budget does not load. */
function BudgetStart({ meta, year }: { meta: BuildMeta; year: number | null }) {
  const overview = useResource("overview", loadOverview);
  let budget = (
    <>
      <SearchAnswer />
      <Loading />
    </>
  );
  if (overview.status === "error") {
    budget = (
      <>
        <SearchAnswer />
        <ErrorNote message={overview.message} />
      </>
    );
  }
  if (overview.status === "ready") {
    const file = overview.data;
    const shown = year ?? startYear(file, meta.example?.year ?? null);
    if (shown == null) {
      budget = <SearchAnswer />;
    } else {
      if (!overviewYears(file).includes(shown)) return <Missing what="page" />;
      budget = <BudgetOverview file={file} year={shown} meta={meta} />;
    }
  }
  return (
    <>
      {budget}
      <WaysIn />
      <Example meta={meta} />
    </>
  );
}

/** The start screen: the budget at a glance with the ways in, or the results of the words in the header's search. */
export function StartScreen({
  meta,
  query,
  year,
}: {
  /** The facts about the build. */
  meta: BuildMeta;
  /** The query of the address, or `""`. */
  query: string;
  /** The budget year of the address, or `null` for the year that the screen picks. */
  year: number | null;
}) {
  if (query.trim().length < MIN_QUERY) {
    return (
      <>
        {query.trim() !== "" && <SearchHint query={query} />}
        <BudgetStart meta={meta} year={year} />
      </>
    );
  }
  return (
    <>
      <Answer
        question={`Which offices and contractors match "${query.trim()}"?`}
        sentences={[
          "The closest office names come first.",
          "After that, each list starts with the largest sum of awards.",
        ]}
      />
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <OfficeResults query={query} />
        <ContractorResults query={query} />
      </div>
    </>
  );
}
