import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { BudgetOverview } from "../components/BudgetOverview";
import { Missing } from "../components/Missing";
import {
  ContractorResults,
  OfficeResults,
  SearchHint,
} from "../components/SearchResults";
import { Answer, ErrorNote, Loading } from "../components/ui";
import { WaysToStart } from "../components/WaysToStart";
import { loadOverview } from "../data/load";
import { useResource } from "../hooks";
import { overviewYears, startYear } from "../lib/overview";
import { MIN_QUERY } from "../lib/search";

/** The top of the start screen while it has no budget to show. */
function SearchAnswer() {
  return (
    <>
      <Answer
        question="Where did the money of a government office go?"
        sentences={[
          "Search an office or a contractor to follow public money in five steps: assigned, released, spent, who got it and what it built.",
        ]}
      />
      <WaysToStart />
    </>
  );
}

/** The budget of a year. While it loads, or when it does not load, the ways to start still show. */
function BudgetStart({ meta, year }: { meta: BuildMeta; year: number | null }) {
  const overview = useResource("overview", loadOverview);
  if (overview.status === "loading") {
    return (
      <>
        <SearchAnswer />
        <Loading />
      </>
    );
  }
  if (overview.status === "error") {
    return (
      <>
        <SearchAnswer />
        <ErrorNote message={overview.message} />
      </>
    );
  }
  const file = overview.data;
  const shown = year ?? startYear(file, meta.example?.year ?? null);
  if (shown == null) return <SearchAnswer />;
  if (!overviewYears(file).includes(shown)) return <Missing what="page" />;
  return <BudgetOverview file={file} year={shown} meta={meta} />;
}

/** The start screen: the budget at a glance, or the results of the words in the header's search. */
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
