import {
  type BuildMeta,
  type CoverageRow,
} from "@ph-money-trail/pipeline/model/files";
import { OFFICE_KINDS } from "@ph-money-trail/pipeline/model/records";
import { SOURCES } from "@ph-money-trail/pipeline/model/sources";
import { OutLink } from "../components/links";
import { SourceCard } from "../components/SourceCard";
import { Answer, ErrorNote, Loading, Section } from "../components/ui";
import { loadCleaning, loadCoverage } from "../data/load";
import { useResource } from "../hooks";
import { countOf, formatDay } from "../lib/words";
import { REPO_URL } from "../site";

/**
 * The sources in the order of the trail: the budget and its audit, then the awards, the projects and the visitor. On a
 * wide screen the first three fill one column and the rest fill the other, and the two end at about the same height.
 */
const ORDER = [
  SOURCES.gaa,
  SOURCES.coa,
  SOURCES["budget-api"],
  SOURCES.philgeps,
  SOURCES.dpwh,
  SOURCES.person,
] as const;

const count = new Intl.NumberFormat("en-PH");

/** The number columns of the coverage table: the count of offices, then one column for each step of the trail. */
const COVERAGE_COLUMNS = [
  { key: "offices", title: "Offices" },
  { key: "assigned", title: "Assigned" },
  { key: "released", title: "Released" },
  { key: "spent", title: "Spent" },
  { key: "awards", title: "Who got it" },
  { key: "projects", title: "What it built" },
] as const satisfies ReadonlyArray<{
  key: Exclude<keyof CoverageRow, "kind">;
  title: string;
}>;

/** How many offices of each kind have each step of the trail. */
function Coverage() {
  const coverage = useResource("coverage", loadCoverage);
  if (coverage.status === "loading") return <Loading />;
  if (coverage.status === "error") {
    return <ErrorNote message={coverage.message} />;
  }
  return (
    <div className="card overflow-x-auto p-4">
      <table className="w-full text-left text-sm">
        <caption className="pb-2 text-left text-muted">
          The count of offices of each kind, and how many of them have each step
          of the trail in the records.
        </caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="py-2 pr-3 font-semibold">
              Kind of office
            </th>
            {COVERAGE_COLUMNS.map((column) => (
              <th
                key={column.key}
                scope="col"
                className="py-2 pl-3 text-right font-semibold"
              >
                {column.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {coverage.data.map((row) => (
            <tr key={row.kind} className="border-line not-last:border-b">
              <th scope="row" className="py-2 pr-3 font-medium">
                {OFFICE_KINDS[row.kind]}
              </th>
              {COVERAGE_COLUMNS.map((column) => (
                <td key={column.key} className="py-2 pl-3 text-right">
                  {count.format(row[column.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** What the cleaning rules changed in the awards. */
function Cleaning() {
  const cleaning = useResource("cleaning", loadCleaning);
  if (cleaning.status === "loading") return <Loading />;
  if (cleaning.status === "error") {
    return <ErrorNote message={cleaning.message} />;
  }
  const { read, kept, withheld, rules } = cleaning.data;
  return (
    <>
      <p className="max-w-3xl text-sm">
        The build read {count.format(read)} awards and kept {count.format(kept)}
        . It withholds the contractor name of {countOf(withheld, "award")},
        because the name reads like a person's name or holds one.
      </p>
      <ul className="card divide-y divide-line px-4 py-1 text-sm">
        {rules.map((rule) => (
          <li
            key={rule.rule}
            className="flex flex-wrap items-baseline justify-between gap-x-4 py-2"
          >
            <span className="min-w-0">{rule.description}</span>
            <span className="shrink-0 font-medium">
              {countOf(rule.awards, "award")}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The page that names every source, its licence, its credit and its known problems. */
export function SourcesScreen({ meta }: { meta: BuildMeta }) {
  return (
    <>
      <Answer
        question="Where do the records come from?"
        sentences={[
          "Every record comes from a public file of the Philippine government that the volunteers of BetterGov.ph collected, cleaned and published.",
          `The site was built from these files on ${formatDay(meta.built)}.`,
        ]}
      />

      <Section title="Credits">
        <p className="max-w-3xl text-sm">
          This project stands on the work of BetterGov.ph and of the volunteers
          who publish its datasets. It is not a part of BetterGov.ph, and it
          speaks for no one there.{" "}
          <OutLink href="https://bettergov.ph">Open BetterGov.ph</OutLink>
        </p>
        <p className="max-w-3xl text-sm">
          The project is not for profit. Its code and the definition of every
          rule are public. <OutLink href={REPO_URL}>Open the code</OutLink>
        </p>
      </Section>

      <Section title="The sources">
        <ul className="-mb-4 gap-4 lg:columns-2">
          {ORDER.map((info) => (
            <SourceCard key={info.id} info={info} meta={meta} />
          ))}
        </ul>
      </Section>

      <Section title="What the records cover">
        <Coverage />
      </Section>

      <Section title="What the build changed">
        <Cleaning />
      </Section>

      <Section title="What the site does not do">
        <ul className="max-w-3xl list-disc space-y-1 pl-5 text-sm">
          <li>
            It has no page about a private person. It hides a contractor name
            that reads like a person's name, but a business named after its
            owner keeps its page. The rules can miss a name.
          </li>
          <li>
            No language model writes a sentence about a company. Each sentence
            is a record or a fixed template filled from a record.
          </li>
          <li>
            A pattern is not a finding. Each pattern shows its rule, its records
            and an ordinary reason for it.
          </li>
          <li>
            It takes no data from the COMPASS map of the audit commission. It
            only links to it.
          </li>
        </ul>
      </Section>
    </>
  );
}
